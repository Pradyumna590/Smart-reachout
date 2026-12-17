import crypto from 'node:crypto';
import { createId, cleanText } from './store.js';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

export async function createStaffUser(store, { name, email, password, role, specialty, village }) {
  const cleanRole = cleanText(role, 20).toLowerCase();
  if (!['expert', 'coordinator'].includes(cleanRole)) {
    throw new Error('Role must be "expert" or "coordinator".');
  }
  const cleanName = cleanText(name, 80);
  const cleanEmail = cleanText(email, 120).toLowerCase();
  if (!cleanName || !cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Valid name and email are required.');
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Staff password must be at least 8 characters long.');
  }

  const created = await store.update((db) => {
    if (db.users.some((u) => u.email === cleanEmail)) {
      throw new Error(`An account with email "${cleanEmail}" already exists.`);
    }
    const user = {
      id: createId('usr'),
      name: cleanName,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      role: cleanRole,
      verified: true,
      specialty: cleanText(specialty, 100) || (cleanRole === 'expert' ? 'Agricultural Advisor' : 'Community Coordinator'),
      village: cleanText(village, 120) || 'Regional Hub',
      crops: 'All Regional Crops',
      joinedAt: new Date().toISOString(),
    };
    db.users.push(user);
    return user;
  });

  return publicUser(created);
}

export async function createSession(store, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const session = {
    id: createId('sess'),
    token,
    userId,
    createdAt: new Date().toISOString(),
  };
  await store.update((db) => {
    db.sessions = db.sessions.filter((s) => s.userId !== userId).concat(
      db.sessions.filter((s) => s.userId === userId).slice(-9)
    );
    db.sessions.push(session);
  });
  return token;
}

export function attachUser(store) {
  return async (req, _res, next) => {
    try {
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      if (!token) {
        req.user = null;
        req.token = null;
        return next();
      }
      const db = await store.read();
      const session = db.sessions.find((s) => s.token === token);
      if (!session) {
        req.user = null;
        req.token = null;
        return next();
      }
      const user = db.users.find((u) => u.id === session.userId);
      req.user = user ? publicUser(user) : null;
      req.token = user ? token : null;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden. This action requires one of these roles: ${roles.join(', ')}.`,
      });
    }
    next();
  };
}
