import { scryptSync } from 'node:crypto';
import type { Context } from 'hono';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { DbSessionRow, WorkerBindings } from './supabase';

export interface TokenPayload {
  sid: string;
  username: string;
  role: 'student' | 'admin';
  iat: number;
  exp: number;
}

export const SESSION_COOKIE_NAME = 'to_uchiha_session';
const encoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function safeEqualText(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(hashA, hashB);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const iterations = 100000;
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return `pbkdf2:${iterations}:${toHex(salt)}:${toHex(new Uint8Array(derived))}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;
  if (storedHash.startsWith('pbkdf2:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 4) return false;
    const iterations = Number(parts[1]);
    const saltHex = parts[2];
    const hashHex = parts[3];
    if (!iterations || !saltHex || !hashHex) return false;

    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const derived = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: fromHex(saltHex), iterations, hash: 'SHA-256' },
      keyMaterial,
      256,
    );
    return safeEqualText(toHex(new Uint8Array(derived)), hashHex);
  }

  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derivedHex = scryptSync(password, salt, 64).toString('hex');
  return safeEqualText(derivedHex, keyHex);
}

async function getSigningKey(env: WorkerBindings): Promise<CryptoKey> {
  const secretSource = env.SESSION_SECRET || env.SUPABASE_SERVICE_ROLE_KEY;
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`to-uchiha:${secretSource}`));
  return crypto.subtle.importKey(
    'raw',
    digest,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export function extractSessionToken(c: Context): { token: string | null; source: 'bearer' | 'cookie' | null } {
  const authHeader = c.req.header('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, source: 'bearer' };
  }

  const cookieHeader = c.req.header('cookie') || '';
  if (cookieHeader) {
    for (const part of cookieHeader.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const name = part.slice(0, idx).trim();
      if (name === SESSION_COOKIE_NAME) {
        const val = decodeURIComponent(part.slice(idx + 1).trim());
        if (val) return { token: val, source: 'cookie' };
      }
    }
  }
  return { token: null, source: null };
}

export function buildSessionCookieHeader(requestUrl: string, token: string, clear = false): string {
  const isHttps = requestUrl.startsWith('https://');
  const attrs = [
    `${SESSION_COOKIE_NAME}=${clear ? '' : encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    clear ? 'Max-Age=0' : `Max-Age=${60 * 60 * 24 * 30}`,
  ];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

export async function createSessionToken(
  supabase: SupabaseClient,
  env: WorkerBindings,
  username: string,
  role: 'student' | 'admin',
): Promise<{ token: string; sid: string }> {
  const sid = crypto.randomUUID();
  const now = Date.now();
  const ttlMs = 1000 * 60 * 60 * 24 * 30;
  const payload: TokenPayload = {
    sid,
    username,
    role,
    iat: now,
    exp: now + ttlMs,
  };

  // Keep up to 2 prior recent sessions so reloading/second tab doesn't abruptly boot the user;
  // Admin Kick still revokes all sessions simultaneously via kickUserSessions().
  if (role === 'student') {
    const { data: existingSessions } = await supabase
      .from('user_sessions')
      .select('sid')
      .eq('username', username)
      .eq('role', 'student')
      .order('last_seen_at', { ascending: false });

    const staleSids = (existingSessions || [])
      .slice(2)
      .map((s) => (s as { sid: string }).sid)
      .filter(Boolean);
    if (staleSids.length > 0) {
      await supabase.from('user_sessions').delete().in('sid', staleSids);
    }
  }

  const nowIso = new Date(now).toISOString();
  const expiresIso = new Date(payload.exp).toISOString();
  const { error } = await supabase.from('user_sessions').insert({
    sid,
    username,
    role,
    last_seen_at: nowIso,
    expires_at: expiresIso,
    kicked: false,
    kick_reason: null,
  });
  if (error) {
    throw new Error(`Gagal membuat sesi login: ${error.message}`);
  }

  const encoded = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await getSigningKey(env);
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(encoded));
  const sig = toBase64Url(new Uint8Array(sigBuf));
  return { token: `${encoded}.${sig}`, sid };
}

export async function verifySessionToken(
  supabase: SupabaseClient,
  env: WorkerBindings,
  token: string,
): Promise<
  | { valid: true; payload: TokenPayload; session: DbSessionRow }
  | { valid: false; kicked: boolean; reason?: string; transientError?: boolean }
> {
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, kicked: false };
  const [encoded, sig] = parts;
  if (!encoded || !sig) return { valid: false, kicked: false };

  try {
    const key = await getSigningKey(env);
    const sigBytes = fromBase64Url(sig);
    const sigOk = await crypto.subtle.verify('HMAC', key, sigBytes, encoder.encode(encoded));
    if (!sigOk) return { valid: false, kicked: false };

    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(encoded))) as TokenPayload;
    if (!payload.sid || !payload.username || !payload.exp || Date.now() > payload.exp) {
      return { valid: false, kicked: false };
    }

    const { data: session, error } = await supabase
      .from('user_sessions')
      .select('sid, username, role, last_seen_at, expires_at, kicked, kick_reason')
      .eq('sid', payload.sid)
      .maybeSingle<DbSessionRow>();

    if (error) {
      return { valid: false, kicked: false, transientError: true };
    }
    if (!session) {
      return { valid: false, kicked: false };
    }
    if (session.kicked) {
      return { valid: false, kicked: true, reason: session.kick_reason ?? undefined };
    }
    if (Date.now() > new Date(session.expires_at).getTime()) {
      return { valid: false, kicked: false };
    }

    return { valid: true, payload, session };
  } catch {
    return { valid: false, kicked: false };
  }
}

export async function kickUserSessions(
  supabase: SupabaseClient,
  username: string,
  reason = 'Sesi Anda telah dihentikan oleh Anggi Sensei.',
): Promise<void> {
  await supabase
    .from('user_sessions')
    .update({ kicked: true, kick_reason: reason })
    .eq('username', username)
    .eq('role', 'student')
    .eq('kicked', false);
}

export async function deleteUserSessions(supabase: SupabaseClient, username: string): Promise<void> {
  await supabase.from('user_sessions').delete().eq('username', username);
}

export async function revokeSession(supabase: SupabaseClient, sid: string): Promise<void> {
  await supabase.from('user_sessions').delete().eq('sid', sid);
}
