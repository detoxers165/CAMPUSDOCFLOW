import crypto from 'node:crypto';
import {
  findUserByEmail,
  insertUserRecord,
  institutionKey,
  listUsersByInstitution,
} from './db.js';

export { institutionKey };
const hash = (password, salt) => crypto.scryptSync(password, salt, 64);

export const hashPassword = password => {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, passwordHash: hash(password, salt).toString('hex') };
};

export async function createUser(dir, { email, password, institution, name }) {
  if (!email?.includes('@') || !institution || (password || '').length < 8) {
    throw new Error('Need an email, an institution and a password of 8+ characters.');
  }
  const cleanEmail = email.toLowerCase();
  await insertUserRecord(dir, {
    email: cleanEmail,
    institution,
    name: name || cleanEmail.split('@')[0],
    status: 'active',
    ...hashPassword(password),
  });
}

const sessions = new Map();
const failures = new Map();
const HOURS = 8 * 3600e3;

export const endSessions = email => {
  for (const [id, s] of sessions) if (s.user.email === email) sessions.delete(id);
};

const token = req => /(?:^|; )session=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
const cookie = (value, age) =>
  `session=${value}; HttpOnly; SameSite=Strict; Path=/api${age === null ? '' : `; Max-Age=${age}`}${
    process.env.NODE_ENV === 'production' ? '; Secure' : ''
  }`;

export function authRoutes(app, dir, publicRoutes) {
  publicRoutes?.(app, dir);

  app.post('/api/auth/login', async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').toLowerCase();
      const password = String(req.body?.password || '').slice(0, 200);
      const f = failures.get(email);
      if (f && f.count >= 5 && Date.now() < f.until) {
        return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
      }
      const u = await findUserByEmail(dir, email);
      const ok = crypto.timingSafeEqual(
        hash(password, u?.salt || 'none'),
        u ? Buffer.from(u.passwordHash, 'hex') : Buffer.alloc(64)
      );
      if (!ok) {
        failures.set(email, { count: (f && Date.now() < f.until ? f.count : 0) + 1, until: Date.now() + 9e5 });
        return res.status(401).json({ error: 'Wrong email or password.' });
      }
      failures.delete(email);
      const id = crypto.randomBytes(32).toString('hex');
      const user = {
        email,
        name: u.name,
        institution: u.institution,
        institutionId: institutionKey(u.institution),
      };
      const remember = req.body.remember === true;
      const life = remember ? 30 * 24 * 3600e3 : HOURS;
      sessions.set(id, { user, expires: Date.now() + life });
      res.setHeader('Set-Cookie', cookie(id, remember ? life / 1000 : null));
      res.json(user);
    } catch (e) {
      next(e);
    }
  });

  app.use('/api', (req, res, next) => {
    if (req.path === '/health') return next();
    const s = sessions.get(token(req));
    if (!s || s.expires < Date.now()) return res.status(401).json({ error: 'Please sign in.' });
    req.user = s.user;
    next();
  });

  app.get('/api/auth/me', (req, res) => res.json(req.user));
  app.post('/api/auth/logout', (req, res) => {
    sessions.delete(token(req));
    res.setHeader('Set-Cookie', cookie('', 0));
    res.json({ ok: true });
  });

  app.get('/api/auth/users', async (req, res, next) => {
    try {
      res.json(await listUsersByInstitution(dir, req.user.institutionId));
    } catch (e) {
      next(e);
    }
  });
}
