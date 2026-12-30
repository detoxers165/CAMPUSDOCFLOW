import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createUser } from './auth.js';
import { compareFields } from './ai.js';

test('authentication and institution isolation', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cdf-'));
  const password = 'test-password-1';
  for (const [email, institution] of [
    ['u1@a.test', 'A College'],
    ['u2@a.test', 'A College'],
    ['u1@b.test', 'B College'],
  ]) {
    await createUser(dir, { email, institution, password });
  }
  const port = 4600 + Math.floor(Math.random() * 300);
  const server = spawn(process.execPath, [fileURLToPath(new URL('./server.js', import.meta.url))], {
    env: {
      ...process.env,
      DATA_DIR: dir,
      UPLOAD_DIR: path.join(dir, 'up'),
      PORT: String(port),
      HOST: '127.0.0.1',
      AI_PROVIDER: 'mock',
      NODE_ENV: 'test',
      DATABASE_URL: '',
    },
  });
  t.after(async () => {
    server.kill();
    await fs.rm(dir, { recursive: true, force: true });
  });
  await new Promise(r => server.stdout.once('data', r));

  const call = (url, cookie, body, method = body ? 'POST' : 'GET') =>
    fetch(`http://127.0.0.1:${port}/api${url}`, {
      method,
      headers: {
        cookie: cookie || '',
        ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body instanceof FormData ? body : body && JSON.stringify(body),
    });
  const login = async email => (await call('/auth/login', '', { email, password })).headers.get('set-cookie').split(';')[0];

  assert.equal((await call('/applications')).status, 401);
  assert.equal((await call('/auth/login', '', { email: 'u1@a.test', password: 'wrong' })).status, 401);

  const [u1, u2, other] = [await login('u1@a.test'), await login('u2@a.test'), await login('u1@b.test')];
  const create = async c => (await call('/applications', c, { applicantName: 'Test Person', email: 'p@x.test' })).json();
  const app = await create(u1);
  const appB = await create(other);

  const upload = async (c, id) => {
    const f = new FormData();
    f.append('documents', new Blob(['%PDF-1.4 same'], { type: 'application/pdf' }), 'aadhaar.pdf');
    return (await call(`/applications/${id}/documents`, c, f)).json();
  };

  const doc = (await upload(u1, app.id)).added[0];
  assert.equal((await upload(other, appB.id)).added[0].duplicate, false, 'no duplicate flag across institutions');
  assert.equal((await upload(u1, (await create(u1)).id)).added[0].duplicate, true);
  assert.equal((await call(`/applications/${app.id}`, other)).status, 404);
  assert.equal((await call(`/documents/${doc.id}/file`, other)).status, 404);
  assert.equal((await call(`/documents/${doc.id}/file`)).status, 401);
  assert.equal((await call(`/documents/${doc.id}/file`, u1)).status, 200);
  assert.equal((await call(`/applications/${app.id}/verify`, u1, undefined, 'POST')).status, 200);

  const done = await (await call(`/applications/${app.id}/decision`, u2, { decision: 'approved' })).json();
  assert.equal(done.review.reviewedBy, 'u2@a.test');
  assert.equal((await call('/auth/users', u2)).status, 200);
  assert.equal((await call(`/applications/${app.id}/documents/${doc.id}`, other, undefined, 'DELETE')).status, 404);

  const afterDocDelete = await (await call(`/applications/${app.id}/documents/${doc.id}`, u2, undefined, 'DELETE')).json();
  assert.equal(afterDocDelete.documents.length, 0);
  assert.equal((await call(`/applications/${app.id}`, u1, undefined, 'DELETE')).status, 200);
  assert.equal((await call(`/applications/${app.id}`, u1)).status, 404);
});

test('name variants are uncertain, clear conflicts fail', () => {
  const run = value =>
    compareFields('Rahul Sharma', [{ name: 'a', extraction: { fields: { name: { value, page: 1, quote: '', confidence: 'high' } } } }], [
      'name',
    ])[0].result;
  assert.equal(run('Rahul Kumar Sharma'), 'uncertain');
  assert.equal(run('Priya Verma'), 'fail');
  assert.equal(run('RAHUL SHARMA'), 'pass');
});
