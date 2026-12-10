import type { Response as ExpressResponse } from 'express';
import type { IncomingMessage, Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import type { StudentActivityEvent, StudentSummary } from '../src/types/jft.ts';
import { SESSION_COOKIE_NAME, verifySessionToken } from './auth.ts';
import { getDb, saveDb } from './storage.ts';

export type AdminRealtimeMessage =
  | {
      type: 'snapshot';
      students: StudentSummary[];
      activityLog: StudentActivityEvent[];
    }
  | {
      type: 'student:upsert';
      student: StudentSummary;
    }
  | {
      type: 'student:deleted';
      username: string;
    }
  | {
      type: 'activity:created';
      event: StudentActivityEvent;
      student?: StudentSummary;
    };

interface AuthedSocket extends WebSocket {
  isAlive?: boolean;
  authRole?: 'admin' | 'student';
  authUsername?: string;
  authSource?: 'cookie' | 'message';
}

const adminSockets = new Set<AuthedSocket>();
const adminSseClients = new Set<ExpressResponse>();
const studentSockets = new Map<string, Set<AuthedSocket>>();

let buildSnapshotFn: (() => { students: StudentSummary[]; activityLog: StudentActivityEvent[] }) | null = null;
let buildStudentSummaryByUsernameFn: ((username: string) => StudentSummary | null) | null = null;

function parseCookieToken(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key !== SESSION_COOKIE_NAME) continue;
    const val = part.slice(eqIdx + 1).trim();
    try {
      return decodeURIComponent(val);
    } catch {
      return val;
    }
  }
  return null;
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore closed socket send errors
    }
  }
}

function writeSsePayload(res: ExpressResponse, serializedJson: string): void {
  if (res.writableEnded || res.destroyed) return;
  try {
    res.write(`data: ${serializedJson}\n\n`);
  } catch {
    adminSseClients.delete(res);
  }
}

export function registerAdminSseClient(res: ExpressResponse): void {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  adminSseClients.add(res);

  if (buildSnapshotFn) {
    const snap = buildSnapshotFn();
    const initialMsg: AdminRealtimeMessage = {
      type: 'snapshot',
      students: snap.students,
      activityLog: snap.activityLog,
    };
    writeSsePayload(res, JSON.stringify(initialMsg));
  }

  const keepalive = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      clearInterval(keepalive);
      adminSseClients.delete(res);
      return;
    }
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(keepalive);
      adminSseClients.delete(res);
    }
  }, 20000);

  res.on('close', () => {
    clearInterval(keepalive);
    adminSseClients.delete(res);
  });
}

export function isStudentSocketConnected(username: string): boolean {
  const set = studentSockets.get(username);
  if (!set || set.size === 0) return false;
  for (const ws of set) {
    if (ws.readyState === WebSocket.OPEN) return true;
  }
  return false;
}

export function broadcastToAdmins(message: AdminRealtimeMessage): void {
  if (adminSockets.size === 0 && adminSseClients.size === 0) return;
  const serialized = JSON.stringify(message);
  for (const ws of adminSockets) {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(serialized);
      } catch {
        // Ignore broken sockets; cleaned up on close/heartbeat
      }
    }
  }
  for (const res of adminSseClients) {
    writeSsePayload(res, serialized);
  }
}

export function broadcastStudentUpsert(username: string): void {
  if (!buildStudentSummaryByUsernameFn) return;
  const summary = buildStudentSummaryByUsernameFn(username);
  if (!summary) return;
  broadcastToAdmins({
    type: 'student:upsert',
    student: summary,
  });
}

export function broadcastActivityEvent(event: StudentActivityEvent): void {
  const summary = buildStudentSummaryByUsernameFn
    ? buildStudentSummaryByUsernameFn(event.username)
    : null;
  broadcastToAdmins({
    type: 'activity:created',
    event,
    student: summary || undefined,
  });
}

export function broadcastStudentDeleted(username: string): void {
  broadcastToAdmins({
    type: 'student:deleted',
    username,
  });
}

export function pushKickToStudent(username: string, reason: string): void {
  const set = studentSockets.get(username);
  if (!set) return;
  for (const ws of set) {
    sendJson(ws, { type: 'kicked', reason });
    try {
      ws.close(4001, 'Kicked by host');
    } catch {
      // Ignore
    }
  }
  studentSockets.delete(username);
}

function detachSocket(ws: AuthedSocket): void {
  if (ws.authRole === 'admin') {
    adminSockets.delete(ws);
    ws.authRole = undefined;
    ws.authUsername = undefined;
    ws.authSource = undefined;
    return;
  }
  if (ws.authRole === 'student' && ws.authUsername) {
    const username = ws.authUsername;
    const set = studentSockets.get(username);
    if (set) {
      set.delete(ws);
      if (set.size === 0) {
        studentSockets.delete(username);
      }
    }
    ws.authRole = undefined;
    ws.authUsername = undefined;
    ws.authSource = undefined;
    broadcastStudentUpsert(username);
  }
}

function attachAuthenticatedSocket(
  ws: AuthedSocket,
  token: string,
  source: 'cookie' | 'message',
): boolean {
  const check = verifySessionToken(token);
  if (!check.valid) {
    if (check.kicked && source === 'message') {
      sendJson(ws, {
        type: 'kicked',
        reason: check.reason || 'Sesi Anda telah dihentikan oleh Host.',
      });
    }
    return false;
  }

  // If already bound to the exact same user & role, remain idempotent (upgrade authSource if needed)
  if (ws.authRole === check.payload.role && ws.authUsername === check.payload.username) {
    if (source === 'message') {
      ws.authSource = 'message';
    }
    return true;
  }

  // Explicit message auth (Bearer token from tab memory) ALWAYS overrides shared browser cookie
  if (ws.authRole) {
    if (source === 'cookie') return true;
    detachSocket(ws);
  }

  ws.authRole = check.payload.role;
  ws.authUsername = check.payload.username;
  ws.authSource = source;

  if (check.payload.role === 'admin') {
    adminSockets.add(ws);
    if (buildSnapshotFn) {
      const snap = buildSnapshotFn();
      sendJson(ws, {
        type: 'snapshot',
        students: snap.students,
        activityLog: snap.activityLog,
      } satisfies AdminRealtimeMessage);
    }
    return true;
  }

  // Student presence socket
  const username = check.payload.username;
  let set = studentSockets.get(username);
  if (!set) {
    set = new Set<AuthedSocket>();
    studentSockets.set(username, set);
  }
  set.add(ws);

  const db = getDb();
  const student = db.students[username];
  if (student) {
    student.lastActiveAt = new Date().toISOString();
    saveDb();
  }
  sendJson(ws, { type: 'presence:ready' });
  broadcastStudentUpsert(username);
  return true;
}

export function initRealtimeServer(
  httpServer: HttpServer,
  handlers: {
    buildSnapshot: () => { students: StudentSummary[]; activityLog: StudentActivityEvent[] };
    buildStudentSummaryByUsername: (username: string) => StudentSummary | null;
  },
): WebSocketServer {
  buildSnapshotFn = handlers.buildSnapshot;
  buildStudentSummaryByUsernameFn = handlers.buildStudentSummaryByUsername;

  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req: IncomingMessage, socket, head) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath !== '/ws') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (rawWs: WebSocket, req: IncomingMessage) => {
    const ws = rawWs as AuthedSocket;
    ws.isAlive = true;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    // Try authenticating immediately via HttpOnly session cookie (overridable by explicit { type: 'auth', token })
    const cookieToken = parseCookieToken(req.headers.cookie);
    if (cookieToken) {
      attachAuthenticatedSocket(ws, cookieToken, 'cookie');
    }

    // Also accept first-message token auth for cross-origin/mobile clients & multi-tab same-browser isolation
    const authTimeout = setTimeout(() => {
      if (!ws.authRole && ws.readyState === WebSocket.OPEN) {
        try {
          ws.close(4003, 'Unauthorized');
        } catch {
          // Ignore
        }
      }
    }, 8000);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString('utf8'));
        if (msg?.type === 'auth' && typeof msg.token === 'string' && msg.token.trim()) {
          const ok = attachAuthenticatedSocket(ws, msg.token.trim(), 'message');
          if (!ok) {
            ws.close(4003, 'Unauthorized');
          }
        } else if (msg?.type === 'ping') {
          sendJson(ws, { type: 'pong' });
        }
      } catch {
        // Ignore malformed frames
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimeout);
      detachSocket(ws);
    });

    ws.on('error', () => {
      clearTimeout(authTimeout);
      detachSocket(ws);
    });
  });

  // Periodic WebSocket keepalive ping so stale mobile tabs clean up promptly
  const interval = setInterval(() => {
    for (const rawWs of wss.clients) {
      const ws = rawWs as AuthedSocket;
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {
        // Ignore
      }
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(interval);
  });

  return wss;
}
