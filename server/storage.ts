import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ActiveExamState,
  ExamAttempt,
  ExamStep,
  Question,
  StudentActivityEvent,
  StudentActivityType,
  StudentPresenceStatus,
} from '../src/types/jft.ts';
import { STEP_1_METADATA, STEP_1_QUESTIONS } from './step1Questions.ts';
import { STEP_2_METADATA, STEP_2_QUESTIONS } from './step2Questions.ts';
import { STEP_3_METADATA, STEP_3_QUESTIONS } from './step3Questions.ts';
import { STEP_4_METADATA, STEP_4_QUESTIONS } from './step4Questions.ts';
import { STEP_5_METADATA, STEP_5_QUESTIONS } from './step5Questions.ts';
import { STEP_6_METADATA, STEP_6_QUESTIONS } from './step6Questions.ts';
import { STEP_7_METADATA, STEP_7_QUESTIONS } from './step7Questions.ts';
import { STEP_8_METADATA, STEP_8_QUESTIONS } from './step8Questions.ts';
import { STEP_9_METADATA, STEP_9_QUESTIONS } from './step9Questions.ts';
import { STEP_10_METADATA, STEP_10_QUESTIONS } from './step10Questions.ts';
import { STEP_11_METADATA, STEP_11_QUESTIONS } from './step11Questions.ts';
import { STEP_12_METADATA, STEP_12_QUESTIONS } from './step12Questions.ts';
import { normalizeMemberName, SEEDED_MEMBERS } from './seededMembers.ts';

export interface StoredStudent {
  username: string;
  fullName: string;
  passwordHash: string;
  memberId?: string;
  needsSetup?: boolean;
  unlockedStep: number;
  irodoriApproved?: boolean;
  kickedFlag: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
  activeExam: ActiveExamState | null;
  savedDrafts?: Record<number, ActiveExamState>;
  firebaseUid?: string;
  cloudEmail?: string;
}

export interface StoredAdmin {
  username: string;
  passwordHash: string;
  claimedAt: string;
}

export interface PersistedSession {
  sid: string;
  username: string;
  role: 'student' | 'admin';
  createdAtMs: number;
  lastSeenAt: number;
  kicked?: boolean;
  kickReason?: string;
}

export interface DatabaseSchema {
  admin: StoredAdmin | null;
  students: Record<string, StoredStudent>;
  deletedSeededMemberIds?: string[];
  sessions?: Record<string, PersistedSession>;
  sessionSecret?: string;
  steps: ExamStep[];
  questions: Question[];
  attempts: ExamAttempt[];
  activityLog?: StudentActivityEvent[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'db.json');
const DB_BACKUP_PATH = path.resolve(DATA_DIR, 'db.backup.json');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

const SEEDED_EXTRA_STEPS: ExamStep[] = [
  STEP_2_METADATA,
  STEP_3_METADATA,
  STEP_4_METADATA,
  STEP_5_METADATA,
  STEP_6_METADATA,
  STEP_7_METADATA,
  STEP_8_METADATA,
  STEP_9_METADATA,
  STEP_10_METADATA,
  STEP_11_METADATA,
  STEP_12_METADATA,
];

const SEEDED_EXTRA_QUESTIONS: Question[] = [
  ...STEP_2_QUESTIONS,
  ...STEP_3_QUESTIONS,
  ...STEP_4_QUESTIONS,
  ...STEP_5_QUESTIONS,
  ...STEP_6_QUESTIONS,
  ...STEP_7_QUESTIONS,
  ...STEP_8_QUESTIONS,
  ...STEP_9_QUESTIONS,
  ...STEP_10_QUESTIONS,
  ...STEP_11_QUESTIONS,
  ...STEP_12_QUESTIONS,
];

function ensureSeededMembers(db: DatabaseSchema): boolean {
  if (!Array.isArray(db.deletedSeededMemberIds)) {
    db.deletedSeededMemberIds = [];
  }
  const deletedSet = new Set(db.deletedSeededMemberIds);
  const existingStudents = Object.values(db.students);
  const existingMemberIds = new Set(
    existingStudents.map((s) => s.memberId).filter((id): id is string => Boolean(id)),
  );
  const existingNormalizedNames = new Set(
    existingStudents.map((s) => normalizeMemberName(s.fullName || '')),
  );

  let changed = false;
  const nowIso = new Date().toISOString();

  for (const def of SEEDED_MEMBERS) {
    if (deletedSet.has(def.memberId)) continue;
    if (existingMemberIds.has(def.memberId)) continue;
    if (existingNormalizedNames.has(normalizeMemberName(def.fullName))) continue;

    // Pick a free internal placeholder key that will never block the member's chosen username
    let key = def.placeholderKey;
    while (db.students[key]) {
      key = `${def.placeholderKey}_${crypto.randomBytes(2).toString('hex')}`;
    }
    db.students[key] = {
      username: key,
      fullName: def.fullName,
      passwordHash: '',
      memberId: def.memberId,
      needsSetup: true,
      unlockedStep: 1,
      kickedFlag: false,
      createdAt: nowIso,
      lastLoginAt: null,
      lastActiveAt: null,
      activeExam: null,
    };
    existingMemberIds.add(def.memberId);
    existingNormalizedNames.add(normalizeMemberName(def.fullName));
    changed = true;
  }

  return changed;
}

function buildInitialData(): DatabaseSchema {
  const initial: DatabaseSchema = {
    admin: null,
    students: {},
    deletedSeededMemberIds: [],
    sessions: {},
    steps: [STEP_1_METADATA, ...SEEDED_EXTRA_STEPS],
    questions: [...STEP_1_QUESTIONS, ...SEEDED_EXTRA_QUESTIONS],
    attempts: [],
    activityLog: [],
  };
  ensureSeededMembers(initial);
  return initial;
}

let cachedDb: DatabaseSchema | null = null;

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function tryReadDbFile(filePath: string): DatabaseSchema | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (parsed && Array.isArray(parsed.steps) && Array.isArray(parsed.questions)) {
      if (!parsed.students || typeof parsed.students !== 'object') {
        parsed.students = {};
      }
      if (!parsed.sessions || typeof parsed.sessions !== 'object') {
        parsed.sessions = {};
      }
      if (!Array.isArray(parsed.attempts)) {
        parsed.attempts = [];
      }
      if (!Array.isArray(parsed.activityLog)) {
        parsed.activityLog = [];
      }
      if (!Array.isArray(parsed.deletedSeededMemberIds)) {
        parsed.deletedSeededMemberIds = [];
      }
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export function getDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDirs();
  const parsed = tryReadDbFile(DB_PATH) || tryReadDbFile(DB_BACKUP_PATH);
  if (parsed) {
    let dirty = false;

    // Safely upgrade seeded Steps 1–12 questions (preserving Admin custom questions, students, attempts, sessions)
    const seededIdPattern = /^s(?:[1-9]|1[0-2])-/;
    const needsSeededSync =
      parsed.questions.some(
        (q) =>
          seededIdPattern.test(q.id) &&
          ((typeof q.promptId === 'string' && q.promptId.trim().length > 0) ||
            (q.section === 'CHOKAI' && (!q.audioUrl || q.audioUrl === 'tts-demo'))),
      ) ||
      !parsed.questions.some((q) => q.id === 's1-mg-08' && Array.isArray(q.highlightTargets) && q.highlightTargets.length > 0) ||
      !parsed.questions.some((q) => q.id === 's9-mg-12' && Array.isArray(q.highlightTargets) && q.highlightTargets.length > 0) ||
      !parsed.questions.some((q) => q.id === 's10-mg-09' && Array.isArray(q.highlightTargets) && q.highlightTargets.length > 0) ||
      !parsed.questions.some((q) => q.id === 's11-mg-06' && Array.isArray(q.highlightTargets) && q.highlightTargets.length > 0) ||
      !parsed.questions.some((q) => q.id === 's12-mg-09' && Array.isArray(q.highlightTargets) && q.highlightTargets.length > 0) ||
      ![STEP_1_METADATA, ...SEEDED_EXTRA_STEPS].every((meta) =>
        parsed.steps.some((s) => s.stepNumber === meta.stepNumber && s.title === meta.title),
      );

    if (needsSeededSync) {
      const customQuestions = parsed.questions.filter((q) => !seededIdPattern.test(q.id));
      parsed.questions = [...STEP_1_QUESTIONS, ...SEEDED_EXTRA_QUESTIONS, ...customQuestions];

      const customSteps = parsed.steps.filter((s) => s.stepNumber < 1 || s.stepNumber > 12);
      parsed.steps = [STEP_1_METADATA, ...SEEDED_EXTRA_STEPS, ...customSteps].sort(
        (a, b) => a.stepNumber - b.stepNumber,
      );
      dirty = true;
    }

    // Migrate compressed Step 3 & Step 9 Chokai audio (.wav -> .mp3) cleanly while keeping Admin edits
    for (const q of parsed.questions) {
      if (q.audioUrl && /^\/assets\/step(?:3|9)\/audio\/chokai_\d{2}\.wav$/.test(q.audioUrl)) {
        q.audioUrl = q.audioUrl.replace(/\.wav$/, '.mp3');
        dirty = true;
      }
    }

    if (ensureSeededMembers(parsed)) {
      dirty = true;
    }

    cachedDb = parsed;
    if (dirty) {
      saveDb();
    }
    return cachedDb;
  }
  cachedDb = buildInitialData();
  saveDb();
  return cachedDb;
}

export function saveDb(): void {
  ensureDirs();
  const db = cachedDb || buildInitialData();
  const serialized = JSON.stringify(db, null, 2);
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, serialized, 'utf8');
  fs.renameSync(tmpPath, DB_PATH);

  // Maintain durable backup whenever accounts, admin, or attempts exist
  if (db.admin || Object.keys(db.students).length > 0 || db.attempts.length > 0) {
    const tmpBackup = `${DB_BACKUP_PATH}.tmp`;
    fs.writeFileSync(tmpBackup, serialized, 'utf8');
    fs.renameSync(tmpBackup, DB_BACKUP_PATH);
  }
}

export function appendActivityEvent(input: {
  type: StudentActivityType;
  username: string;
  fullName: string;
  detail?: string;
  stepNumber?: number;
  score?: number;
  passed?: boolean;
}): StudentActivityEvent {
  const db = getDb();
  if (!Array.isArray(db.activityLog)) {
    db.activityLog = [];
  }
  const event: StudentActivityEvent = {
    id: crypto.randomUUID(),
    type: input.type,
    username: input.username,
    fullName: input.fullName,
    timestamp: new Date().toISOString(),
    detail: input.detail,
    stepNumber: input.stepNumber,
    score: input.score,
    passed: input.passed,
  };
  db.activityLog.unshift(event);
  if (db.activityLog.length > 60) {
    db.activityLog = db.activityLog.slice(0, 60);
  }
  saveDb();
  return event;
}

export function getStudentStatus(
  student: StoredStudent,
  online: boolean,
): StudentPresenceStatus {
  if (student.needsSetup) return 'PENDING_SETUP';
  if (student.kickedFlag) return 'KICKED';
  if (student.activeExam && Date.now() < student.activeExam.expiresAtMs) {
    return online ? 'IN_EXAM' : 'IN_EXAM';
  }
  return online ? 'ONLINE' : 'OFFLINE';
}
