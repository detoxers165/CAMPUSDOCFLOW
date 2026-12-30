import fs from 'node:fs/promises';
import path from 'node:path';

export const dbEnabled = () =>
  process.env.NODE_ENV !== 'test' && Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());

export const institutionKey = name =>
  String(name || '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

let pool = null;
let initPromise = null;

function normalizePgUrl(raw) {
  let url = raw.trim().replace(/^["']|["']$/g, '');
  const schemeEnd = url.indexOf('://');
  const lastAt = url.lastIndexOf('@');
  if (schemeEnd >= 0 && lastAt > schemeEnd) {
    const colon = url.indexOf(':', schemeEnd + 3);
    if (colon > schemeEnd && colon < lastAt) {
      const user = url.slice(schemeEnd + 3, colon);
      let pass = url.slice(colon + 1, lastAt);
      if (pass.startsWith('[') && pass.endsWith(']')) {
        const inner = pass.slice(1, -1);
        if (inner.toUpperCase() === 'YOUR-PASSWORD') {
          throw new Error('Replace [YOUR-PASSWORD] in backend/.env DATABASE_URL with your actual Supabase database password.');
        }
        pass = inner;
      }
      // Encode reserved URI characters if password isn't already percent-encoded cleanly
      const encodedPass = /[^A-Za-z0-9\-._~%]/.test(pass) ? encodeURIComponent(pass) : pass;
      url = `${url.slice(0, schemeEnd + 3)}${user}:${encodedPass}@${url.slice(lastAt + 1)}`;
    }
  }
  return url;
}

async function getPool() {
  if (!pool) {
    let pgMod;
    try {
      pgMod = await import('pg');
    } catch {
      throw new Error('PostgreSQL driver "pg" is not installed yet. Run "npm install" inside backend.');
    }
    const Pool = pgMod.default?.Pool || pgMod.Pool;
    const url = normalizePgUrl(process.env.DATABASE_URL);
    const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
    const useSsl = process.env.DATABASE_SSL === 'true' || (!isLocal && process.env.DATABASE_SSL !== 'false');
    pool = new Pool({
      connectionString: url,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }
  return pool;
}

export async function initDb() {
  if (!dbEnabled()) return;
  if (!initPromise) {
    initPromise = (async () => {
      const p = await getPool();
      await p.query(`
        create table if not exists public.cdf_users (
          email text primary key,
          name text not null,
          role text not null default 'member',
          institution text not null,
          institution_id text not null,
          salt text not null,
          password_hash text not null,
          status text not null default 'active',
          created_at timestamptz not null default now()
        );
        create index if not exists idx_cdf_users_inst on public.cdf_users (institution_id);
        alter table public.cdf_users alter column role set default 'member';
        do $$
        begin
          alter table public.cdf_users drop constraint if exists cdf_users_role_check;
        exception when undefined_object then
          null;
        end $$;

        create table if not exists public.cdf_applications (
          id text primary key,
          institution_id text not null,
          institution text not null,
          applicant_name text not null,
          email text not null,
          workflow text not null default 'admission',
          reference_number text not null default '',
          status text not null default 'draft',
          documents jsonb not null default '[]'::jsonb,
          report jsonb,
          review jsonb,
          history jsonb not null default '[]'::jsonb,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        );
        create index if not exists idx_cdf_apps_inst on public.cdf_applications (institution_id, created_at desc);

        create table if not exists public.cdf_workflows (
          institution_id text not null,
          name text not null,
          required jsonb not null,
          compare jsonb not null,
          updated_at timestamptz not null default now(),
          primary key (institution_id, name)
        );

        alter table public.cdf_workflows add column if not exists criteria jsonb;

        alter table public.cdf_users enable row level security;
        alter table public.cdf_applications enable row level security;
        alter table public.cdf_workflows enable row level security;

        do $$
        begin
          revoke all on table public.cdf_users from anon, authenticated;
          revoke all on table public.cdf_applications from anon, authenticated;
          revoke all on table public.cdf_workflows from anon, authenticated;
        exception when undefined_object then
          null;
        end $$;
      `);
    })().catch(err => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

// ---------- Local JSON fallback helpers (used when DATABASE_URL is not set) ----------
let jsonUserQueue = Promise.resolve();
let jsonAppQueue = Promise.resolve();

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
}

async function writeJsonAtomic(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(`${file}.tmp`, JSON.stringify(value, null, 2));
  await fs.rename(`${file}.tmp`, file);
}

function withJsonUsers(dir, change) {
  const file = path.join(dir, 'users.json');
  const run = jsonUserQueue.then(async () => {
    const users = await readJson(file, []);
    const out = await change(users);
    await writeJsonAtomic(file, users);
    return out;
  });
  jsonUserQueue = run.catch(() => {});
  return run;
}

function withJsonApps(dir, fn, save = true) {
  const file = path.join(dir, 'applications.json');
  const run = jsonAppQueue.then(async () => {
    const items = await readJson(file, []);
    const out = await fn(items);
    if (save) await writeJsonAtomic(file, items);
    return out;
  });
  jsonAppQueue = run.catch(() => {});
  return run;
}

const mapAppRow = row => ({
  id: row.id,
  institution: row.institution,
  institutionId: row.institution_id,
  applicantName: row.applicant_name,
  email: row.email,
  workflow: row.workflow,
  referenceNumber: row.reference_number || '',
  status: row.status,
  documents: row.documents || [],
  report: row.report || null,
  review: row.review || undefined,
  history: row.history || [],
  createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
});

const mapUserRow = row => ({
  email: row.email,
  name: row.name,
  institution: row.institution,
  institutionId: row.institution_id,
  salt: row.salt,
  passwordHash: row.password_hash,
  status: row.status,
});

// ---------- Users API ----------
export async function findUserByEmail(dir, email) {
  const clean = String(email || '').toLowerCase();
  if (!dbEnabled()) {
    const users = await readJson(path.join(dir, 'users.json'), []);
    return users.find(u => u.email === clean);
  }
  await initDb();
  const { rows } = await (await getPool()).query('select * from public.cdf_users where email = $1 limit 1', [clean]);
  return rows[0] ? mapUserRow(rows[0]) : undefined;
}

export async function listUsersByInstitution(dir, instId) {
  if (!dbEnabled()) {
    const users = await readJson(path.join(dir, 'users.json'), []);
    return users
      .filter(u => institutionKey(u.institution) === instId)
      .map(({ email, name, status }) => ({ email, name, status: status || 'active' }));
  }
  await initDb();
  const { rows } = await (await getPool()).query(
    'select email, name, status from public.cdf_users where institution_id = $1 order by created_at asc',
    [instId]
  );
  return rows;
}

export async function insertUserRecord(dir, user) {
  const email = user.email.toLowerCase();
  const instId = institutionKey(user.institution);
  if (!dbEnabled()) {
    return withJsonUsers(dir, users => {
      if (users.some(u => u.email === email)) throw new Error('That email already exists.');
      users.push({ ...user, email, status: user.status || 'active' });
      return true;
    });
  }
  await initDb();
  try {
    await (await getPool()).query(
      `insert into public.cdf_users (email, name, role, institution, institution_id, salt, password_hash, status)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [email, user.name, 'member', user.institution, instId, user.salt, user.passwordHash, user.status || 'active']
    );
    return true;
  } catch (err) {
    if (err.code === '23505') throw new Error('That email already exists.');
    throw err;
  }
}

export async function updateUserPasswordRecord(dir, email, { salt, passwordHash }) {
  const clean = email.toLowerCase();
  if (!dbEnabled()) {
    return withJsonUsers(dir, users => {
      const target = users.find(u => u.email === clean);
      if (target) Object.assign(target, { salt, passwordHash });
    });
  }
  await initDb();
  await (await getPool()).query('update public.cdf_users set salt = $2, password_hash = $3 where email = $1', [
    clean,
    salt,
    passwordHash,
  ]);
}

// ---------- Applications API ----------
const mineJson = (items, instId) => items.filter(a => (a.institutionId || institutionKey(a.institution)) === instId);

export async function listApplicationsByInstitution(dir, instId) {
  if (!dbEnabled()) {
    return withJsonApps(dir, items => mineJson(items, instId), false);
  }
  await initDb();
  const { rows } = await (await getPool()).query(
    'select * from public.cdf_applications where institution_id = $1 order by created_at desc',
    [instId]
  );
  return rows.map(mapAppRow);
}

export async function getApplicationById(dir, id, instId) {
  if (!dbEnabled()) {
    return withJsonApps(dir, items => mineJson(items, instId).find(a => a.id === id) || null, false);
  }
  await initDb();
  const { rows } = await (await getPool()).query(
    'select * from public.cdf_applications where id = $1 and institution_id = $2 limit 1',
    [id, instId]
  );
  return rows[0] ? mapAppRow(rows[0]) : null;
}

export async function createApplicationRecord(dir, item) {
  if (!dbEnabled()) {
    await withJsonApps(dir, items => {
      items.unshift(item);
    });
    return item;
  }
  await initDb();
  await (await getPool()).query(
    `insert into public.cdf_applications
     (id, institution_id, institution, applicant_name, email, workflow, reference_number, status, documents, report, review, history, created_at, updated_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11::jsonb,$12::jsonb,$13,$14)`,
    [
      item.id,
      item.institutionId,
      item.institution,
      item.applicantName,
      item.email,
      item.workflow,
      item.referenceNumber || '',
      item.status,
      JSON.stringify(item.documents || []),
      item.report ? JSON.stringify(item.report) : null,
      item.review ? JSON.stringify(item.review) : null,
      JSON.stringify(item.history || []),
      item.createdAt,
      item.updatedAt || item.createdAt,
    ]
  );
  return item;
}

export async function mutateInstitutionApplications(dir, instId, fn) {
  if (!dbEnabled()) {
    return withJsonApps(dir, items => fn(mineJson(items, instId)));
  }
  await initDb();
  const client = await (await getPool()).connect();
  try {
    await client.query('begin');
    const { rows } = await client.query(
      'select * from public.cdf_applications where institution_id = $1 order by created_at desc for update',
      [instId]
    );
    const apps = rows.map(mapAppRow);
    const snapshot = new Map(apps.map(a => [a.id, JSON.stringify(a)]));
    const result = await fn(apps);

    for (const app of apps) {
      if (snapshot.get(app.id) !== JSON.stringify(app)) {
        await client.query(
          `update public.cdf_applications
           set status = $2, documents = $3::jsonb, report = $4::jsonb, review = $5::jsonb, history = $6::jsonb, updated_at = $7
           where id = $1 and institution_id = $8`,
          [
            app.id,
            app.status,
            JSON.stringify(app.documents || []),
            app.report ? JSON.stringify(app.report) : null,
            app.review ? JSON.stringify(app.review) : null,
            JSON.stringify(app.history || []),
            app.updatedAt || new Date().toISOString(),
            instId,
          ]
        );
      }
    }
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteApplicationRecord(dir, id, instId) {
  if (!dbEnabled()) {
    return withJsonApps(dir, items => {
      const target = mineJson(items, instId).find(a => a.id === id);
      if (!target) return null;
      const idx = items.findIndex(a => a.id === id);
      items.splice(idx, 1);
      return target.documents || [];
    });
  }
  await initDb();
  const { rows } = await (await getPool()).query(
    'delete from public.cdf_applications where id = $1 and institution_id = $2 returning documents',
    [id, instId]
  );
  return rows[0] ? rows[0].documents || [] : null;
}

export async function findDocumentById(dir, docId, instId) {
  const apps = await listApplicationsByInstitution(dir, instId);
  return apps.flatMap(a => a.documents || []).find(d => d.id === docId) || null;
}

// ---------- Workflows API ----------
export async function readWorkflowOverrides(dir, instId) {
  if (!dbEnabled()) {
    const all = await readJson(path.join(dir, 'workflows.json'), {});
    return all[instId] || {};
  }
  await initDb();
  const { rows } = await (await getPool()).query(
    'select name, required, compare, criteria from public.cdf_workflows where institution_id = $1',
    [instId]
  );
  return Object.fromEntries(rows.map(r => [r.name, { required: r.required, compare: r.compare, criteria: r.criteria || undefined }]));
}

export async function saveWorkflowOverride(dir, instId, name, data) {
  if (!dbEnabled()) {
    return withJsonApps(
      dir,
      async () => {
        const wfFile = path.join(dir, 'workflows.json');
        const all = await readJson(wfFile, {});
        (all[instId] ||= {})[name] = data;
        await writeJsonAtomic(wfFile, all);
      },
      false
    );
  }
  await initDb();
  await (await getPool()).query(
    `insert into public.cdf_workflows (institution_id, name, required, compare, updated_at, criteria)
     values ($1, $2, $3::jsonb, $4::jsonb, now(), $5::jsonb)
     on conflict (institution_id, name)
     do update set required = excluded.required, compare = excluded.compare, criteria = excluded.criteria, updated_at = now()`,
    [instId, name, JSON.stringify(data.required), JSON.stringify(data.compare), JSON.stringify(data.criteria || null)]
  );
}
