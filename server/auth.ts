import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb, saveDb, type PersistedSession } from './storage.ts';

export const SESSION_COOKIE_NAME = 'to_uchiha_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365 * 10; // 10 years (permanent until logout/admin kick)

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;

  const db = getDb();
  if (!db.sessionSecret) {
    db.sessionSecret = crypto.randomBytes(32).toString('hex');
    saveDb();
  }
  return db.sessionSecret;
}

export interface TokenPayload {
  sid: string;
  username: string;
  role: 'student' | 'admin';
  iat: number;
}

export type ActiveSession = PersistedSession;

function getSessionMap(): Record<string, PersistedSession> {
  const db = getDb();
  if (!db.sessions || typeof db.sessions !== 'object') {
    db.sessions = {};
  }
  return db.sessions;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

export function safeEqualText(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function createSessionToken(username: string, role: 'student' | 'admin'): { token: string; sid: string } {
  const sid = crypto.randomUUID();
  const now = Date.now();
  const payload: TokenPayload = {
    sid,
    username,
    role,
    iat: now,
  };

  const sessions = getSessionMap();

  // For single-active student enforcement on explicit new login, replace older active sessions cleanly
  if (role === 'student') {
    for (const [existingSid, session] of Object.entries(sessions)) {
      if (session.role === 'student' && session.username === username) {
        delete sessions[existingSid];
      }
    }
  }

  sessions[sid] = {
    sid,
    username,
    role,
    createdAtMs: now,
    lastSeenAt: now,
  };
  saveDb();

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return { token: `${encoded}.${sig}`, sid };
}

export function verifySessionToken(
  token: string,
): { valid: true; payload: TokenPayload; session: ActiveSession } | { valid: false; kicked: boolean; reason?: string } {
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, kicked: false };
  const [encoded, sig] = parts;
  if (!encoded || !sig) return { valid: false, kicked: false };

  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  if (!safeEqualText(sig, expectedSig)) return { valid: false, kicked: false };

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.sid || !payload.username || !payload.role) {
      return { valid: false, kicked: false };
    }
    const sessions = getSessionMap();
    const session = sessions[payload.sid];
    if (!session) {
      return { valid: false, kicked: false };
    }
    if (session.kicked) {
      return { valid: false, kicked: true, reason: session.kickReason };
    }
    if (payload.role === 'student') {
      const db = getDb();
      const student = db.students[payload.username];
      if (!student) {
        delete sessions[payload.sid];
        saveDb();
        return { valid: false, kicked: false };
      }
      if (student.kickedFlag) {
        return {
          valid: false,
          kicked: true,
          reason: 'Sesi Anda telah dihentikan oleh Host (Anggi Sensei).',
        };
      }
    }
    session.lastSeenAt = Date.now();
    return { valid: true, payload, session };
  } catch {
    return { valid: false, kicked: false };
  }
}

export function kickUserSessions(username: string, reason = 'Sesi Anda telah dihentikan oleh Anggi Sensei.'): boolean {
  const sessions = getSessionMap();
  let kickedAny = false;
  for (const session of Object.values(sessions)) {
    if (session.role === 'student' && session.username === username && !session.kicked) {
      session.kicked = true;
      session.kickReason = reason;
      kickedAny = true;
    }
  }
  if (kickedAny) saveDb();
  return kickedAny;
}

export function deleteUserSessions(username: string): void {
  const sessions = getSessionMap();
  let changed = false;
  for (const [sid, session] of Object.entries(sessions)) {
    if (session.role === 'student' && session.username === username) {
      delete sessions[sid];
      changed = true;
    }
  }
  if (changed) saveDb();
}

export function revokeSession(sid: string): void {
  const sessions = getSessionMap();
  if (sessions[sid]) {
    delete sessions[sid];
    saveDb();
  }
}

export function isStudentOnline(username: string): boolean {
  const now = Date.now();
  const sessions = getSessionMap();
  for (const session of Object.values(sessions)) {
    if (
      session.role === 'student' &&
      session.username === username &&
      !session.kicked &&
      now - session.lastSeenAt < 1000 * 60 * 5
    ) {
      return true;
    }
  }
  return false;
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string' && xfProto.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  return Boolean(req.secure);
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const encoded = encodeURIComponent(token);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encoded}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function extractSessionToken(req: Request): { token: string | null; viaCookie: boolean } {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function passesOriginCheck(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const expectedHost = (
    (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host'].split(',')[0].trim()) ||
    req.headers.host ||
    ''
  ).toLowerCase();
  if (!expectedHost) return true;
  try {
    return new URL(origin).host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

export interface AuthenticatedRequest extends Request {
  auth?: TokenPayload;
}

export function requireAuth(role?: 'student' | 'admin') {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const { token, viaCookie } = extractSessionToken(req);
    if (!token) {
      res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
      return;
    }

    if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
      if (!passesOriginCheck(req)) {
        res.status(403).json({ error: 'Permintaan lintas origin ditolak.' });
        return;
      }
    }

    const check = verifySessionToken(token);
    if (!check.valid) {
      if (check.kicked) {
        clearSessionCookie(req, res);
        res.status(401).json({
          error: check.reason || 'Sesi Anda telah dihentikan oleh Host.',
          kicked: true,
        });
        return;
      }
      res.status(401).json({ error: 'Sesi login telah berakhir. Silakan login kembali.' });
      return;
    }
    if (role && check.payload.role !== role) {
      res.status(403).json({ error: 'Akses ditolak untuk peran Anda.' });
      return;
    }
    req.auth = check.payload;
    next();
  };
}
