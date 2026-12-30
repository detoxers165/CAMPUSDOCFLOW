import fs from 'node:fs/promises';
import path from 'node:path';

export const storageEnabled = () =>
  process.env.NODE_ENV !== 'test' &&
  Boolean(process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());

const getConfig = () => ({
  baseUrl: process.env.SUPABASE_URL.trim().replace(/\/+$/, ''),
  key: process.env.SUPABASE_SERVICE_ROLE_KEY.trim(),
  bucket: (process.env.SUPABASE_STORAGE_BUCKET || 'campusdocflow-docs').trim(),
});

const authHeaders = (key, extra = {}) => ({
  apikey: key,
  Authorization: `Bearer ${key}`,
  ...extra,
});

const encodeKey = key =>
  String(key)
    .split('/')
    .map(seg => encodeURIComponent(seg))
    .join('/');

let bucketReadyPromise = null;

export async function ensureBucket() {
  if (!storageEnabled()) return;
  if (!bucketReadyPromise) {
    bucketReadyPromise = (async () => {
      const { baseUrl, key, bucket } = getConfig();
      const checkRes = await fetch(`${baseUrl}/storage/v1/bucket/${encodeURIComponent(bucket)}`, {
        headers: authHeaders(key),
      });
      if (checkRes.ok) return;
      const createRes = await fetch(`${baseUrl}/storage/v1/bucket`, {
        method: 'POST',
        headers: authHeaders(key, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ id: bucket, name: bucket, public: false }),
      });
      if (!createRes.ok && createRes.status !== 409) {
        const msg = await createRes.text();
        throw new Error(`Could not initialize Supabase Storage bucket "${bucket}": ${msg.slice(0, 200)}`);
      }
    })().catch(err => {
      bucketReadyPromise = null;
      throw err;
    });
  }
  return bucketReadyPromise;
}

export async function saveUploadedFile(uploadDir, docKey, bytes, mimeType) {
  if (!storageEnabled()) {
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, path.basename(docKey)), bytes);
    return;
  }
  await ensureBucket();
  const { baseUrl, key, bucket } = getConfig();
  const res = await fetch(`${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeKey(docKey)}`, {
    method: 'POST',
    headers: authHeaders(key, {
      'Content-Type': mimeType,
      'x-upsert': 'true',
    }),
    body: bytes,
  });
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Supabase Storage upload failed (${res.status}): ${msg.slice(0, 200)}`);
  }
}

export async function readUploadedFile(uploadDir, doc) {
  if (!storageEnabled()) {
    const file = path.join(uploadDir, path.basename(doc.url));
    return fs.readFile(file);
  }
  await ensureBucket();
  const { baseUrl, key, bucket } = getConfig();
  const docKey = doc.storageKey || path.basename(doc.url);
  const res = await fetch(`${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeKey(docKey)}`, {
    headers: authHeaders(key),
  });
  if (res.status === 404 || res.status === 400) {
    const err = new Error('File not found in storage');
    err.status = 404;
    throw err;
  }
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Supabase Storage download failed (${res.status}): ${msg.slice(0, 200)}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

export async function deleteUploadedFiles(uploadDir, docs = []) {
  if (!docs.length) return;
  if (!storageEnabled()) {
    await Promise.all(docs.map(d => fs.rm(path.join(uploadDir, path.basename(d.url)), { force: true })));
    return;
  }
  await ensureBucket();
  const { baseUrl, key, bucket } = getConfig();
  const prefixes = docs.map(d => d.storageKey || path.basename(d.url)).filter(Boolean);
  if (!prefixes.length) return;
  await fetch(`${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}`, {
    method: 'DELETE',
    headers: authHeaders(key, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ prefixes }),
  }).catch(() => {});
}
