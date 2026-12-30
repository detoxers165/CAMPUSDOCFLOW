import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import multer from 'multer';
import { z } from 'zod';
import { aiEnabled, extract, compareFields, TYPES, VERSION } from './ai.js';
import { writeReport } from './report.js';
import { ruleChecks, eligibility, eligibilityCheck } from './rules.js';
import { fileURLToPath } from 'node:url';
import { authRoutes } from './auth.js';
import { accountRoutes } from './account.js';
import { overallResult, isDuplicateAcrossApplications } from './verification.js';
import {
  dbEnabled,
  initDb,
  listApplicationsByInstitution,
  getApplicationById,
  createApplicationRecord,
  mutateInstitutionApplications,
  deleteApplicationRecord,
  findDocumentById,
  readWorkflowOverrides,
  saveWorkflowOverride,
} from './db.js';
import {
  storageEnabled,
  ensureBucket,
  saveUploadedFile,
  readUploadedFile,
  deleteUploadedFiles,
} from './storage.js';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '../data'));
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../uploads'));
await fs.mkdir(DATA_DIR, { recursive: true });
await fs.mkdir(UPLOAD_DIR, { recursive: true });
if (dbEnabled()) {
  await initDb();
}
if (storageEnabled()) {
  await ensureBucket();
}

const httpError = (status, message) => Object.assign(new Error(message), { status });
const findIn = (items, id) => {
  const x = items.find(a => a.id === id);
  if (!x) throw httpError(404, 'Application not found');
  return x;
};
const wrap = fn => (req, res, next) => fn(req, res).catch(next);
const log = (item, action, user) => {
  (item.history ||= []).push({ action, by: user.email, at: new Date().toISOString() });
  item.updatedAt = new Date().toISOString();
};

function sniff(b) {
  if (b.subarray(0, 5).toString() === '%PDF-') return ['application/pdf', '.pdf'];
  if (b.subarray(0, 3).toString('hex') === 'ffd8ff') return ['image/jpeg', '.jpg'];
  if (b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return ['image/png', '.png'];
  return null;
}

const app = express();
app.set('trust proxy', 1);
const allowedOrigins = (
  process.env.FRONTEND_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5175,http://127.0.0.1:5175'
)
  .split(',')
  .map(x => x.trim());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      callback(httpError(403, 'Origin not allowed'));
    },
  })
);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use('/api', (req, res, next) => {
  if (process.env.NODE_ENV === 'production' && !dbEnabled() && req.path !== '/health') {
    return res
      .status(503)
      .json({ error: 'Production mode requires DATABASE_URL to be configured.' });
  }
  next();
});
app.use(express.json({ limit: '2mb' }));
authRoutes(app, DATA_DIR, accountRoutes);

// Uploaded files are served through an API route, never as a public static directory.
const allowed = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, _file, cb) => cb(null, crypto.randomUUID()),
});
const upload = multer({
  storage,
  limits: { fileSize: Number(process.env.MAX_FILE_MB || 12) * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) =>
    allowed.has(file.mimetype) ? cb(null, true) : cb(httpError(400, 'Only PDF, JPG and PNG files are accepted.')),
});

const ApplicationInput = z.object({
  applicantName: z.string().trim().min(2).max(120),
  email: z.string().email(),
  workflow: z.enum(['admission', 'scholarship', 'onboarding', 'general']).default('admission'),
  referenceNumber: z.string().trim().max(60).optional().default(''),
});

app.get('/api/health', (_req, res) =>
  res.json({
    ok: true,
    service: 'CampusDocFlow API',
    mode: aiEnabled() ? 'gemini' : 'mock',
    database: dbEnabled() ? 'supabase-postgres' : 'local-json',
    storage: storageEnabled() ? 'supabase-storage' : 'local-disk',
  })
);

app.get(
  '/api/applications',
  wrap(async (req, res) => res.json(await listApplicationsByInstitution(DATA_DIR, req.user.institutionId)))
);

app.get(
  '/api/applications/:id',
  wrap(async (req, res) => {
    const a = await getApplicationById(DATA_DIR, req.params.id, req.user.institutionId);
    if (!a) throw httpError(404, 'Application not found');
    res.json(a);
  })
);

app.get(
  '/api/applications/:id/report',
  wrap(async (req, res) => {
    const a = await getApplicationById(DATA_DIR, req.params.id, req.user.institutionId);
    if (!a) throw httpError(404, 'Application not found');
    if (!a.report) throw httpError(404, 'No report yet. Run verification first.');
    res.json(a.report);
  })
);

app.get(
  '/api/applications/:id/report.pdf',
  wrap(async (req, res) => {
    const a = await getApplicationById(DATA_DIR, req.params.id, req.user.institutionId);
    if (!a?.report) throw httpError(404, 'No report yet. Run verification first.');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="verification-report.pdf"');
    res.setHeader('Cache-Control', 'private, no-store');
    writeReport(a, res);
  })
);

app.get(
  '/api/documents/:id',
  wrap(async (req, res) => {
    const d = await findDocumentById(DATA_DIR, req.params.id, req.user.institutionId);
    if (!d) throw httpError(404, 'Document not found');
    res.json(d);
  })
);

app.get(
  '/api/documents/:id/file',
  wrap(async (req, res) => {
    const d = await findDocumentById(DATA_DIR, req.params.id, req.user.institutionId);
    if (!d) throw httpError(404, 'Document not found');
    const bytes = await readUploadedFile(UPLOAD_DIR, d);
    res.setHeader('Content-Type', d.mimeType);
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(d.name)}`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(bytes);
  })
);

app.post(
  '/api/applications',
  wrap(async (req, res) => {
    const parsed = ApplicationInput.safeParse(req.body);
    if (!parsed.success) throw httpError(400, 'Please check the application details.');
    const item = {
      id: crypto.randomUUID(),
      ...parsed.data,
      institution: req.user.institution,
      institutionId: req.user.institutionId,
      status: 'draft',
      documents: [],
      report: null,
      createdAt: new Date().toISOString(),
    };
    log(item, 'created', req.user);
    await createApplicationRecord(DATA_DIR, item);
    res.status(201).json(item);
  })
);

app.post(
  '/api/applications/:id/documents',
  upload.array('documents', 12),
  wrap(async (req, res) => {
    const files = req.files || [];
    const uploadedDocs = [];
    try {
      if (!files.length) throw httpError(400, 'Choose at least one PDF or image.');
      const checked = [];
      for (const f of files) {
        const bytes = await fs.readFile(f.path);
        const type = sniff(bytes);
        const name = Buffer.from(f.originalname, 'latin1').toString('utf8');
        if (!type) throw httpError(400, `${name} is not a valid PDF, JPG or PNG file.`);
        checked.push({ f, bytes, name, type, sha256: crypto.createHash('sha256').update(bytes).digest('hex') });
      }
      for (const item of checked) {
        const [mimeType, ext] = item.type;
        const fileId = crypto.randomUUID() + ext;
        const storageKey = `${req.user.institutionId}/${fileId}`;
        await saveUploadedFile(UPLOAD_DIR, storageKey, item.bytes, mimeType);
        item.storageKey = storageKey;
        item.fileId = fileId;
        uploadedDocs.push({ storageKey, url: `/uploads/${fileId}` });
      }
      const out = await mutateInstitutionApplications(DATA_DIR, req.user.institutionId, async items => {
        const item = findIn(items, req.params.id);
        const added = [];
        const batchHashes = [];
        for (const { f, name, type: [mimeType], sha256, storageKey, fileId } of checked) {
          const duplicate = isDuplicateAcrossApplications(items, item.id, sha256, batchHashes);
          batchHashes.push(sha256);
          if (duplicate) {
            for (const application of items) {
              for (const previous of application.documents || []) {
                if (previous.sha256 === sha256) previous.duplicate = true;
              }
            }
          }
          const doc = {
            id: crypto.randomUUID(),
            name,
            mimeType,
            size: f.size,
            sha256,
            duplicate,
            storageKey,
            url: `/uploads/${fileId}`,
            uploadedAt: new Date().toISOString(),
            extractedFields: {},
          };
          item.documents.push(doc);
          added.push(doc);
        }
        item.status = 'submitted';
        item.report = null;
        delete item.review;
        log(item, `uploaded ${added.length} document(s)`, req.user);
        return { application: item, added };
      });
      uploadedDocs.length = 0;
      res.status(201).json(out);
    } finally {
      await Promise.all(files.map(f => fs.rm(f.path, { force: true })));
      if (uploadedDocs.length) {
        await deleteUploadedFiles(UPLOAD_DIR, uploadedDocs).catch(() => {});
      }
    }
  })
);

const requirements = {
  admission: ['10th marksheet', '12th marksheet', 'identity proof', 'transfer certificate'],
  scholarship: ['income certificate', 'identity proof', 'academic marksheet', 'bank proof'],
  onboarding: ['identity proof', 'education certificate', 'experience certificate'],
  general: ['supporting document'],
};
const COMPARE = ['name', 'dateOfBirth', 'fatherName'];

async function readWorkflows(instId) {
  const saved = await readWorkflowOverrides(DATA_DIR, instId);
  return Object.fromEntries(
    Object.entries(requirements).map(([k, required]) => [k, saved[k] || { required, compare: COMPARE }])
  );
}

app.get(
  '/api/workflows',
  wrap(async (req, res) => res.json({ types: TYPES, workflows: await readWorkflows(req.user.institutionId) }))
);

app.put(
  '/api/workflows/:name',
  wrap(async (req, res) => {
    const parsed = z
      .object({
        required: z.array(z.enum(TYPES)).min(1),
        compare: z.array(z.enum(COMPARE)),
        criteria: z
          .object({
            minPercentage: z.number().min(0).max(100).nullable().optional(),
            maxFamilyIncome: z.number().min(0).nullable().optional(),
          })
          .optional(),
      })
      .safeParse(req.body);
    if (!Object.hasOwn(requirements, req.params.name)) throw httpError(404, 'Workflow not found');
    if (!parsed.success) throw httpError(400, 'Choose at least one valid required document.');
    await saveWorkflowOverride(DATA_DIR, req.user.institutionId, req.params.name, parsed.data);
    res.json(parsed.data);
  })
);

const RULES = [
  ['12th marksheet', /\b(12th|xii|hsc|higher secondary|senior secondary|(class|std) 12|12 marksheet)/],
  ['10th marksheet', /\b(10th|ssc|matric|secondary|(class|std) (10|x)\b|10 marksheet)/],
  ['income certificate', /income/],
  ['bank proof', /bank|passbook/],
  ['transfer certificate', /\b(transfer|tc)\b/],
  ['experience certificate', /experience|employment|relieving/],
  ['identity proof', /\b(aadhaa?r|identity|passport|pan card|voter|id)\b/],
  ['education certificate', /degree|diploma|education/],
  ['academic marksheet', /mark ?sheet|marks/],
];

function classify(name) {
  const s = name.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, ' ');
  return RULES.find(([, re]) => re.test(s))?.[0] || 'supporting document';
}

const satisfies = (need, type) =>
  need === type ||
  need === 'supporting document' ||
  (need === 'academic marksheet' && /(1[02]th|graduation) marksheet/.test(type)) ||
  (need === 'identity proof' && type === 'pan card') ||
  (need === 'education certificate' && type === 'graduation marksheet');

async function readDocuments(docs) {
  const out = new Map();
  const todo = docs.filter(d => d.extraction?.version !== VERSION);
  for (let i = 0; i < todo.length; i += 3) {
    await Promise.all(
      todo.slice(i, i + 3).map(async d => {
        try {
          out.set(d.id, await extract(await readUploadedFile(UPLOAD_DIR, d), d.mimeType));
        } catch (e) {
          console.error(`Extraction failed for document ${d.id}:`, e.message);
          out.set(d.id, { error: e.reason || 'AI could not read this document.' });
        }
      })
    );
  }
  return out;
}

app.post(
  '/api/applications/:id/verify',
  wrap(async (req, res) => {
    const ai = aiEnabled();
    const before = await getApplicationById(DATA_DIR, req.params.id, req.user.institutionId);
    if (!before) throw httpError(404, 'Application not found');
    const results = ai ? await readDocuments(before.documents) : new Map();
    const workflows = await readWorkflows(req.user.institutionId);
    res.json(
      await mutateInstitutionApplications(DATA_DIR, req.user.institutionId, items => {
        const item = findIn(items, req.params.id);
        if (!item.documents.length) throw httpError(400, 'Upload documents before verification.');
        const rules = workflows[item.workflow] || workflows.general;
        const required = rules.required;
        if (item.documents.length !== before.documents.length) {
          throw httpError(409, 'Documents changed during verification. Run it again.');
        }
        const docs = item.documents.map(d => {
          const extraction = ai ? results.get(d.id) || d.extraction : undefined;
          return {
            ...d,
            extraction,
            extractedFields: extraction?.fields || {},
            documentType: extraction?.documentType || classify(d.name),
          };
        });
        const unread = ai ? docs.filter(d => !d.extraction?.fields) : docs;
        const missing = required.filter(r => !docs.some(d => satisfies(r, d.documentType)));
        const duplicateFiles = docs.filter(d => d.duplicate);
        const checks = [
          {
            name: 'Required document coverage',
            result: missing.length ? (unread.length ? 'uncertain' : 'fail') : unread.length ? 'uncertain' : 'pass',
            detail: missing.length
              ? `Missing: ${missing.join(', ')}`
              : ai && !unread.length
                ? 'All required categories appear present.'
                : 'All categories appear present; some were judged by file name only.',
          },
          {
            name: 'Duplicate upload check',
            result: duplicateFiles.length ? 'uncertain' : 'pass',
            detail: duplicateFiles.length
              ? `${duplicateFiles.length} possible duplicate upload(s) detected.`
              : 'No exact duplicate uploads detected.',
          },
          {
            name: 'Document content extraction',
            result: ai && !unread.length ? 'pass' : 'uncertain',
            detail: !ai
              ? 'Mock mode: document contents were not read.'
              : unread.length
                ? `Could not read: ${unread.map(d => `${d.name} (${d.extraction?.error})`).join(', ')}. Run verification again to retry.`
                : `AI read ${docs.length} document(s). Check the values against the originals.`,
          },
          ...(ai ? compareFields(item.applicantName, docs, rules.compare) : []),
          ...(ai ? ruleChecks(docs, items.filter(a => a.id !== item.id).flatMap(a => a.documents || [])) : []),
        ];
        const eligible = eligibility(rules.criteria, docs, missing);
        if (eligible) checks.push(eligibilityCheck(eligible));
        const result = overallResult(checks);
        item.documents = docs;
        item.report = {
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          checks,
          missingDocuments: missing,
          eligibility: eligible,
          documents: docs.map(d => ({
            id: d.id,
            name: d.name,
            type: d.documentType,
            typeConfidence: d.extraction?.typeConfidence ?? null,
            fields: d.extractedFields,
          })),
          recommendedActions: checks.filter(c => c.result !== 'pass').map(c => `Review: ${c.name}`),
          rules,
          summary: missing.length
            ? `Application needs ${missing.length} required document(s).`
            : 'Required document categories appear complete; manual content review is still required.',
          overall: result,
          authenticity: 'not_verified',
          interpretation:
            result === 'pass'
              ? 'Automated checks passed; document authenticity is not verified.'
              : result === 'fail'
                ? 'One or more automated checks failed and require reviewer attention.'
                : 'One or more checks are inconclusive and require reviewer attention.',
        };
        item.status = 'ready_for_review';
        delete item.review;
        log(item, 'verification report generated', req.user);
        return item;
      })
    );
  })
);

app.post(
  '/api/applications/:id/decision',
  wrap(async (req, res) => {
    const parsed = z
      .object({
        decision: z.enum(['approved', 'rejected', 'request_information']),
        comments: z.string().max(1000).optional().default(''),
      })
      .safeParse(req.body);
    if (!parsed.success) throw httpError(400, 'Invalid decision');
    res.json(
      await mutateInstitutionApplications(DATA_DIR, req.user.institutionId, items => {
        const item = findIn(items, req.params.id);
        if (!item.report) throw httpError(409, 'Run verification before recording a decision.');
        item.status = parsed.data.decision;
        item.review = { ...parsed.data, reviewedBy: req.user.email, reviewedAt: new Date().toISOString() };
        log(item, `reviewer: ${parsed.data.decision}`, req.user);
        return item;
      })
    );
  })
);

app.delete(
  '/api/applications/:id',
  wrap(async (req, res) => {
    const removedDocs = await deleteApplicationRecord(DATA_DIR, req.params.id, req.user.institutionId);
    if (!removedDocs) throw httpError(404, 'Application not found');
    await deleteUploadedFiles(UPLOAD_DIR, removedDocs);
    res.json({ ok: true, id: req.params.id });
  })
);

app.delete(
  '/api/applications/:id/documents/:docId',
  wrap(async (req, res) => {
    const out = await mutateInstitutionApplications(DATA_DIR, req.user.institutionId, items => {
      const item = findIn(items, req.params.id);
      const idx = (item.documents || []).findIndex(d => d.id === req.params.docId);
      if (idx < 0) throw httpError(404, 'Document not found');
      const [removed] = item.documents.splice(idx, 1);
      item.report = null;
      delete item.review;
      item.status = item.documents.length ? 'submitted' : 'draft';
      log(item, `removed document ${removed.name}`, req.user);
      return { application: item, removed };
    });
    await deleteUploadedFiles(UPLOAD_DIR, [out.removed]);
    res.json(out.application);
  })
);

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return res
      .status(400)
      .json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File exceeds upload size limit.' : 'Upload limit exceeded.' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Server error. Check the backend terminal.' : err.message });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, process.env.HOST || '127.0.0.1', () =>
  console.log(
    `CampusDocFlow API running at http://localhost:${port} (${dbEnabled() ? 'Supabase Postgres' : 'Local JSON'}, ${
      storageEnabled() ? 'Supabase Storage' : 'Local Disk'
    })`
  )
);
