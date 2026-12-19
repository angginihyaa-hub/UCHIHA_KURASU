import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import {
  clearSessionCookie,
  createSessionToken,
  deleteUserSessions,
  extractSessionToken,
  hashPassword,
  isStudentOnline,
  kickUserSessions,
  requireAuth,
  revokeSession,
  safeEqualText,
  setSessionCookie,
  verifyPassword,
  verifySessionToken,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  broadcastActivityEvent,
  broadcastStudentDeleted,
  broadcastStudentUpsert,
  initRealtimeServer,
  isStudentSocketConnected,
  pushKickToStudent,
  registerAdminSseClient,
} from './server/realtime.ts';
import {
  appendActivityEvent,
  getDb,
  getStudentStatus,
  saveDb,
  UPLOADS_DIR,
  type DatabaseSchema,
  type StoredStudent,
} from './server/storage.ts';
import { normalizeMemberName } from './server/seededMembers.ts';
import { verifyFirebaseIdToken } from './server/firebaseVerify.ts';
import {
  SECTION_LABELS,
  type ActiveExamState,
  type ExamAttempt,
  type JftSection,
  type PublicQuestion,
  type Question,
  type QuestionEvaluation,
  type SectionScoreBreakdown,
  type StudentSummary,
} from './src/types/jft.ts';

const PORT = Number(process.env.PORT) || 3000;
const VALID_SECTIONS: JftSection[] = ['MOJI_GOI', 'KAIWA_HYOGEN', 'CHOKAI', 'DOKKAI'];
const ALLOWED_MEDIA_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
  '.pdf': 'application/pdf',
};

function sanitizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim();
}

function sanitizeMediaUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed === 'tts-demo') return 'tts-demo';
  if (
    trimmed.startsWith('/api/media/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/irodori/')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function normalizeSection(raw: unknown): JftSection {
  if (typeof raw !== 'string') return 'MOJI_GOI';
  const norm = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (norm === 'moji_goi' || norm === 'mojigoi') return 'MOJI_GOI';
  if (norm === 'kaiwa_hyogen' || norm === 'kaiwa') return 'KAIWA_HYOGEN';
  if (norm === 'choukai' || norm === 'chokai') return 'CHOKAI';
  if (norm === 'dokkai') return 'DOKKAI';
  const upper = raw.trim().toUpperCase();
  if (VALID_SECTIONS.includes(upper as JftSection)) return upper as JftSection;
  return 'MOJI_GOI';
}

function parseHighlightTargets(raw: unknown): string[] | undefined {
  if (Array.isArray(raw)) {
    const clean = raw
      .filter((v): v is string => typeof v === 'string')
      .map((v) => v.trim())
      .filter(Boolean);
    return clean.length > 0 ? clean : undefined;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const clean = raw
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
    return clean.length > 0 ? clean : undefined;
  }
  return undefined;
}

function buildStudentSummary(db: DatabaseSchema, s: StoredStudent): StudentSummary {
  const studentAttempts = db.attempts.filter((a) => a.username === s.username);
  const latest = studentAttempts[0] || null;
  const activeStep = s.activeExam ? s.activeExam.stepNumber : null;
  const activeTotal = activeStep
    ? db.questions.filter((q) => q.stepNumber === activeStep).length
    : 0;
  const activeAnswered = s.activeExam ? Object.keys(s.activeExam.answers).length : 0;
  const online = isStudentSocketConnected(s.username) || isStudentOnline(s.username);

  return {
    username: s.username,
    fullName: s.fullName,
    memberId: s.memberId,
    needsSetup: Boolean(s.needsSetup),
    unlockedStep: s.unlockedStep,
    irodoriApproved: Boolean(s.irodoriApproved),
    status: getStudentStatus(s, online),
    activeStep,
    activeAnsweredCount: activeAnswered,
    activeTotalQuestions: activeTotal,
    lastScore: latest ? latest.score : null,
    lastPassed: latest ? latest.passed : null,
    lastAttemptAt: latest ? latest.submittedAt : null,
    totalAttempts: studentAttempts.length,
    createdAt: s.createdAt,
    lastLoginAt: s.lastLoginAt ?? null,
    lastActiveAt: s.lastActiveAt ?? s.lastLoginAt ?? s.createdAt ?? null,
    firebaseUid: s.firebaseUid,
    cloudEmail: s.cloudEmail,
  };
}

function buildAllStudentSummaries(db: DatabaseSchema): StudentSummary[] {
  return Object.values(db.students)
    .map((s) => buildStudentSummary(db, s))
    .sort((a, b) => {
      const aTime = Date.parse(a.lastActiveAt || a.createdAt || '') || 0;
      const bTime = Date.parse(b.lastActiveAt || b.createdAt || '') || 0;
      return bTime - aTime;
    });
}

function toPublicQuestion(q: Question): PublicQuestion {
  return {
    id: q.id,
    stepNumber: q.stepNumber,
    section: q.section,
    points: q.points,
    promptJp: q.promptJp,
    highlightTargets: q.highlightTargets,
    options: q.options,
    optionImages: q.optionImages,
    imageUrl: q.imageUrl,
    imageQualityMode: q.imageQualityMode,
    audioUrl: q.audioUrl,
    audioScriptJp: q.audioUrl === 'tts-demo' ? q.audioScriptJp : undefined,
    maxAudioPlays: q.maxAudioPlays,
  };
}

function gradeAndFinalizeExam(username: string, autoSubmitted: boolean): ExamAttempt | null {
  const db = getDb();
  const student = db.students[username];
  if (!student || !student.activeExam) return null;

  const active = student.activeExam;
  const stepInfo = db.steps.find((s) => s.stepNumber === active.stepNumber) || {
    stepNumber: active.stepNumber,
    title: `Step ${active.stepNumber}`,
    subtitle: '',
    durationMinutes: 60,
    passingScore: 220,
    maxScore: 250,
  };

  const questions = db.questions.filter((q) => q.stepNumber === active.stepNumber);
  const totalQuestions = questions.length;
  const maxScore = stepInfo.maxScore || 250;
  const passingScore = Math.max(220, stepInfo.passingScore || 220);

  const sectionBuckets: Record<
    JftSection,
    { correct: number; total: number; earnedWeight: number; totalWeight: number }
  > = {
    MOJI_GOI: { correct: 0, total: 0, earnedWeight: 0, totalWeight: 0 },
    KAIWA_HYOGEN: { correct: 0, total: 0, earnedWeight: 0, totalWeight: 0 },
    CHOKAI: { correct: 0, total: 0, earnedWeight: 0, totalWeight: 0 },
    DOKKAI: { correct: 0, total: 0, earnedWeight: 0, totalWeight: 0 },
  };

  let correctCount = 0;
  let totalWeight = 0;
  let earnedWeight = 0;
  const optionKeys = ['A', 'B', 'C', 'D'] as const;

  const evaluations: QuestionEvaluation[] = questions.map((q, idx) => {
    const qWeight = typeof q.points === 'number' && q.points > 0 ? q.points : 1;
    totalWeight += qWeight;

    const selectedRaw = active.answers[q.id];
    const selectedIndex =
      typeof selectedRaw === 'number' && selectedRaw >= 0 && selectedRaw < q.options.length
        ? selectedRaw
        : null;
    const selectedKey = selectedIndex !== null ? optionKeys[selectedIndex] : null;
    const correctKey = optionKeys[q.correctIndex] || 'A';
    const isCorrect = selectedIndex === q.correctIndex;

    if (isCorrect) {
      correctCount += 1;
      earnedWeight += qWeight;
    }

    sectionBuckets[q.section].total += 1;
    sectionBuckets[q.section].totalWeight += qWeight;
    if (isCorrect) {
      sectionBuckets[q.section].correct += 1;
      sectionBuckets[q.section].earnedWeight += qWeight;
    }

    let specificWrongReason: string | undefined;
    if (!isCorrect) {
      if (selectedKey && q.wrongReasons?.[selectedKey]) {
        specificWrongReason = q.wrongReasons[selectedKey];
      } else if (selectedIndex !== null && q.optionExplanations?.[selectedIndex]) {
        specificWrongReason = q.optionExplanations[selectedIndex];
      } else if (selectedIndex === null) {
        specificWrongReason = 'Soal belum dijawab sebelum batas waktu 60 menit berakhir.';
      }
    }

    return {
      questionId: q.id,
      questionNumber: idx + 1,
      section: q.section,
      promptJp: q.promptJp,
      highlightTargets: q.highlightTargets,
      options: q.options,
      optionImages: q.optionImages,
      selectedIndex,
      selectedKey,
      correctIndex: q.correctIndex,
      correctKey,
      isCorrect,
      explanation: q.explanation,
      specificWrongReason,
      wrongReasons: q.wrongReasons,
      imageUrl: q.imageUrl,
      audioUrl: q.audioUrl,
      audioScriptJp: q.audioScriptJp,
    };
  });

  const score = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * maxScore) : 0;
  const passed = score >= passingScore;

  const sectionBreakdown: SectionScoreBreakdown[] = VALID_SECTIONS.map((sec) => {
    const b = sectionBuckets[sec];
    const maxPts = totalWeight > 0 ? Math.round((b.totalWeight / totalWeight) * maxScore) : 0;
    const earnedPts = totalWeight > 0 ? Math.round((b.earnedWeight / totalWeight) * maxScore) : 0;
    return {
      section: sec,
      correct: b.correct,
      total: b.total,
      earnedPoints: earnedPts,
      maxPoints: maxPts,
    };
  });

  const nowMs = Date.now();
  const maxDurationSec = stepInfo.durationMinutes * 60;
  const durationSecondsUsed = Math.min(
    maxDurationSec,
    Math.max(1, Math.round((nowMs - active.startedAtMs) / 1000)),
  );

  const attempt: ExamAttempt = {
    id: active.attemptId,
    username: student.username,
    fullName: student.fullName,
    stepNumber: active.stepNumber,
    stepTitle: stepInfo.title,
    startedAt: new Date(active.startedAtMs).toISOString(),
    submittedAt: new Date(nowMs).toISOString(),
    durationSecondsUsed,
    autoSubmitted,
    score,
    maxScore,
    passingScore,
    passed,
    correctCount,
    totalQuestions,
    sectionBreakdown,
    evaluations,
  };

  if (passed && student.unlockedStep <= active.stepNumber) {
    student.unlockedStep = active.stepNumber + 1;
  }
  if (student.savedDrafts && student.savedDrafts[active.stepNumber]) {
    delete student.savedDrafts[active.stepNumber];
  }
  student.activeExam = null;
  student.lastActiveAt = new Date(nowMs).toISOString();
  db.attempts.unshift(attempt);
  saveDb();

  const ev = appendActivityEvent({
    type: 'EXAM_SUBMITTED',
    username: student.username,
    fullName: student.fullName,
    stepNumber: attempt.stepNumber,
    score: attempt.score,
    passed: attempt.passed,
    detail: `Menyelesaikan Step ${attempt.stepNumber} (${attempt.score}/${attempt.maxScore} · ${attempt.passed ? 'LULUS' : 'ULANG'})`,
  });
  broadcastActivityEvent(ev);
  return attempt;
}

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const envUser = process.env.ADMIN_USERNAME?.trim();
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (envUser && envPass) {
    return { username: envUser, password: envPass };
  }
  return null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));

  // Prevent browser/proxy caching on dynamic auth, exam, and admin APIs
  app.use(['/api/auth', '/api/student', '/api/exam', '/api/admin'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  // Health & Auth Status
  app.get('/api/auth/status', (_req, res) => {
    const db = getDb();
    const envAdmin = getEnvAdminCredentials();
    res.json({
      adminConfiguredViaEnv: Boolean(envAdmin),
      adminClaimed: Boolean(envAdmin || db.admin),
    });
  });

  // Restore permanent active session (via HttpOnly cookie or Bearer token)
  app.get('/api/auth/me', (req, res) => {
    const { token } = extractSessionToken(req);
    if (!token) {
      res.status(401).json({ error: 'Belum ada sesi aktif.' });
      return;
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
      clearSessionCookie(req, res);
      res.status(401).json({ error: 'Sesi tidak ditemukan.' });
      return;
    }

    if (check.payload.role === 'admin') {
      res.json({
        token,
        user: {
          username: check.payload.username,
          fullName: 'Anggi Sensei (Host)',
          role: 'admin',
          unlockedStep: 99,
        },
      });
      return;
    }

    const db = getDb();
    const student = db.students[check.payload.username];
    if (!student) {
      clearSessionCookie(req, res);
      res.status(401).json({ error: 'Akun tidak ditemukan.' });
      return;
    }

    res.json({
      token,
      user: {
        username: student.username,
        fullName: student.fullName,
        role: 'student',
        unlockedStep: student.unlockedStep,
        irodoriApproved: Boolean(student.irodoriApproved),
        firebaseUid: student.firebaseUid,
        cloudEmail: student.cloudEmail,
      },
    });
  });

  // List pre-registered members who have not yet created their username & password
  app.get('/api/auth/pending-members', (_req, res) => {
    const db = getDb();
    const members = Object.values(db.students)
      .filter((s) => Boolean(s.needsSetup) && Boolean(s.memberId))
      .map((s) => ({
        memberId: s.memberId as string,
        fullName: s.fullName,
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
    res.json({ members });
  });

  // Student Registration & Pre-Registered Member First-Time Activation
  app.post('/api/auth/register', async (req, res) => {
    const username = sanitizeUsername(req.body?.username);
    const rawFullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const memberId = typeof req.body?.memberId === 'string' ? req.body.memberId.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const firebaseIdToken =
      typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';

    if (username.length < 3 || username.length > 32 || !/^[a-zA-Z0-9_.-]+$/.test(username)) {
      res.status(400).json({ error: 'Username harus 3–32 karakter (huruf, angka, titik, atau garis bawah).' });
      return;
    }
    if (password.length < 4 || password.length > 64) {
      res.status(400).json({ error: 'Password minimal 4 karakter.' });
      return;
    }

    let verifiedCloud: { uid: string; email: string } | null = null;
    if (firebaseIdToken) {
      try {
        const verified = await verifyFirebaseIdToken(firebaseIdToken);
        if (!verified.emailVerified || !verified.email) {
          res.status(401).json({ error: 'Email Google harus terverifikasi agar akun tersimpan permanen.' });
          return;
        }
        verifiedCloud = { uid: verified.uid, email: verified.email };
      } catch (err) {
        res.status(401).json({
          error: err instanceof Error ? err.message : 'Verifikasi akun Google gagal.',
        });
        return;
      }
    }

    const db = getDb();
    const key = username.toLowerCase();

    // Check if activating a pre-registered member by memberId or matching fullName
    let targetPending: StoredStudent | null = null;
    if (memberId) {
      const matched = Object.values(db.students).find((s) => s.memberId === memberId);
      if (!matched) {
        res.status(404).json({ error: 'Data member tidak ditemukan.' });
        return;
      }
      if (!matched.needsSetup) {
        res.status(409).json({
          error: 'Akun member ini sudah aktif. Silakan masuk melalui tab Masuk Siswa menggunakan username dan password Anda.',
        });
        return;
      }
      targetPending = matched;
    } else if (rawFullName) {
      const normalized = normalizeMemberName(rawFullName);
      const matchedPending = Object.values(db.students).find(
        (s) => Boolean(s.needsSetup) && normalizeMemberName(s.fullName) === normalized,
      );
      if (matchedPending) {
        targetPending = matchedPending;
      }
    }

    const finalFullName = targetPending ? targetPending.fullName : rawFullName;
    if (finalFullName.length < 2 || finalFullName.length > 60) {
      res.status(400).json({ error: 'Pilih nama member atau isi nama lengkap (2–60 karakter).' });
      return;
    }

    if (db.students[key] && (!targetPending || key !== targetPending.username)) {
      res.status(409).json({ error: 'Username sudah digunakan. Silakan pilih username lain.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const unlockedStep = targetPending ? Math.max(1, targetPending.unlockedStep || 1) : 1;
    const oldPlaceholderKey = targetPending ? targetPending.username : null;

    if (oldPlaceholderKey && oldPlaceholderKey !== key) {
      delete db.students[oldPlaceholderKey];
    }

    const passwordHash = hashPassword(password);
    db.students[key] = {
      username: key,
      fullName: finalFullName,
      passwordHash,
      memberId: targetPending?.memberId,
      needsSetup: false,
      unlockedStep,
      kickedFlag: false,
      createdAt: nowIso,
      lastLoginAt: nowIso,
      lastActiveAt: nowIso,
      activeExam: null,
      firebaseUid: verifiedCloud?.uid,
      cloudEmail: verifiedCloud?.email,
    };
    saveDb();

    const { token } = createSessionToken(key, 'student');
    setSessionCookie(req, res, token);

    if (oldPlaceholderKey && oldPlaceholderKey !== key) {
      broadcastStudentDeleted(oldPlaceholderKey);
    }

    const regEvent = appendActivityEvent({
      type: 'REGISTERED',
      username: key,
      fullName: finalFullName,
      detail: targetPending
        ? 'Member mengaktivasi username & password permanen lalu masuk ke portal'
        : 'Peserta baru mendaftar akun permanen dan masuk ke portal',
    });
    broadcastActivityEvent(regEvent);

    res.status(201).json({
      token,
      user: {
        username: key,
        fullName: finalFullName,
        role: 'student',
        unlockedStep,
        irodoriApproved: Boolean(targetPending?.irodoriApproved),
        firebaseUid: verifiedCloud?.uid,
        cloudEmail: verifiedCloud?.email,
      },
      cloudBackup: {
        passwordHash,
        memberId: targetPending?.memberId || '',
        unlockedStep,
        createdAt: nowIso,
      },
    });
  });

  // Student Login
  app.post('/api/auth/login', async (req, res) => {
    const rawIdentifier = sanitizeUsername(req.body?.username);
    const username = rawIdentifier.toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const firebaseIdToken =
      typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Masukkan username dan password.' });
      return;
    }

    const db = getDb();
    const student = db.students[username];

    // If someone tries logging in using an unactivated member name or placeholder
    if (student?.needsSetup) {
      res.status(403).json({
        error: 'Akun member belum diaktivasi. Silakan buat Username dan Password terlebih dahulu di tab Aktivasi Member.',
      });
      return;
    }

    if (!student) {
      const normalized = normalizeMemberName(rawIdentifier);
      const pendingByName = Object.values(db.students).find(
        (s) => Boolean(s.needsSetup) && normalizeMemberName(s.fullName) === normalized,
      );
      if (pendingByName) {
        res.status(403).json({
          error: 'Nama Anda terdaftar sebagai member, namun belum memiliki username & password. Silakan aktivasi terlebih dahulu di tab Aktivasi Member.',
        });
        return;
      }
      res.status(401).json({
        error: 'Username atau password salah.',
        notFoundLocally: true,
      });
      return;
    }

    if (!student.passwordHash || !verifyPassword(password, student.passwordHash)) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }

    if (firebaseIdToken && !student.firebaseUid) {
      try {
        const verified = await verifyFirebaseIdToken(firebaseIdToken);
        if (verified.emailVerified && verified.email) {
          student.firebaseUid = verified.uid;
          student.cloudEmail = verified.email;
        }
      } catch {
        // Non-fatal; proceed with normal login
      }
    }

    const nowIso = new Date().toISOString();
    student.kickedFlag = false;
    student.lastLoginAt = nowIso;
    student.lastActiveAt = nowIso;
    saveDb();

    const { token } = createSessionToken(student.username, 'student');
    setSessionCookie(req, res, token);

    const loginEvent = appendActivityEvent({
      type: 'LOGGED_IN',
      username: student.username,
      fullName: student.fullName,
      detail: 'Masuk ke portal simulasi',
    });
    broadcastActivityEvent(loginEvent);

    res.json({
      token,
      user: {
        username: student.username,
        fullName: student.fullName,
        role: 'student',
        unlockedStep: student.unlockedStep,
        irodoriApproved: Boolean(student.irodoriApproved),
        firebaseUid: student.firebaseUid,
        cloudEmail: student.cloudEmail,
      },
      cloudBackup: {
        passwordHash: student.passwordHash,
        memberId: student.memberId || '',
        unlockedStep: student.unlockedStep,
        createdAt: student.createdAt,
      },
    });
  });

  // Restore permanent student account & progress from verified Firebase Cloud (survives republish/new link)
  app.post('/api/auth/cloud-hydrate', async (req, res) => {
    const firebaseIdToken =
      typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';
    const usernameInput = sanitizeUsername(req.body?.username).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const profile = req.body?.profile;
    const incomingAttempts = Array.isArray(req.body?.attempts) ? req.body.attempts : [];
    const incomingDrafts =
      req.body?.drafts && typeof req.body.drafts === 'object' ? req.body.drafts : {};

    if (!firebaseIdToken || !profile || typeof profile !== 'object') {
      res.status(400).json({ error: 'Data pemulihan akun cloud tidak lengkap.' });
      return;
    }

    let verified: { uid: string; email: string; emailVerified: boolean };
    try {
      verified = await verifyFirebaseIdToken(firebaseIdToken);
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Verifikasi sesi Google gagal.',
      });
      return;
    }

    if (!verified.emailVerified || verified.uid !== String(profile.uid || '')) {
      res.status(403).json({ error: 'Akun Google tidak cocok dengan pemilik akun permanen ini.' });
      return;
    }

    const profileUsername = sanitizeUsername(profile.username).toLowerCase();
    const profileFullName =
      typeof profile.fullName === 'string' ? profile.fullName.trim().slice(0, 60) : '';
    const profilePasswordHash =
      typeof profile.passwordHash === 'string' ? profile.passwordHash : '';
    const profileMemberId =
      typeof profile.memberId === 'string' ? profile.memberId.trim().slice(0, 64) : '';
    const profileUnlockedStep = Math.max(
      1,
      Math.min(30, Math.floor(Number(profile.unlockedStep) || 1)),
    );

    if (!profileUsername || !profileFullName || !profilePasswordHash) {
      res.status(400).json({ error: 'Profil akun permanen tidak valid.' });
      return;
    }

    // Require matching username & password when provided (standard login recovery)
    if (usernameInput && usernameInput !== profileUsername) {
      res.status(401).json({
        error: `Akun permanen pada Google ini terdaftar dengan username @${profileUsername}. Gunakan username tersebut untuk masuk.`,
      });
      return;
    }
    if (!password || !verifyPassword(password, profilePasswordHash)) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }

    const db = getDb();
    if (
      profileMemberId &&
      Array.isArray(db.deletedSeededMemberIds) &&
      db.deletedSeededMemberIds.includes(profileMemberId)
    ) {
      res.status(403).json({ error: 'Akun ini telah dihapus oleh Host (Anggi Sensei).' });
      return;
    }

    // Clean any unactivated placeholder for the same memberId or fullName
    for (const [k, existingSt] of Object.entries(db.students)) {
      if (
        existingSt.needsSetup &&
        ((profileMemberId && existingSt.memberId === profileMemberId) ||
          normalizeMemberName(existingSt.fullName) === normalizeMemberName(profileFullName))
      ) {
        delete db.students[k];
        broadcastStudentDeleted(k);
      }
    }

    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    const existingLocal = db.students[profileUsername];
    const mergedUnlockedStep = Math.max(
      profileUnlockedStep,
      existingLocal ? existingLocal.unlockedStep : 1,
    );

    const mergedDrafts: Record<number, ActiveExamState> = {
      ...(existingLocal?.savedDrafts || {}),
    };
    for (const rawDraft of Object.values(incomingDrafts)) {
      if (!rawDraft || typeof rawDraft !== 'object') continue;
      const d = rawDraft as ActiveExamState;
      if (
        typeof d.attemptId === 'string' &&
        typeof d.stepNumber === 'number' &&
        typeof d.expiresAtMs === 'number' &&
        d.expiresAtMs > nowMs
      ) {
        const localD = mergedDrafts[d.stepNumber];
        if (!localD || (d.updatedAtMs || 0) >= (localD.updatedAtMs || 0)) {
          mergedDrafts[d.stepNumber] = {
            attemptId: d.attemptId,
            stepNumber: d.stepNumber,
            startedAtMs: Number(d.startedAtMs) || nowMs,
            expiresAtMs: Number(d.expiresAtMs),
            answers: d.answers && typeof d.answers === 'object' ? d.answers : {},
            flagged: Array.isArray(d.flagged) ? d.flagged : [],
            audioPlayCounts:
              d.audioPlayCounts && typeof d.audioPlayCounts === 'object' ? d.audioPlayCounts : {},
            currentIndex: Math.max(0, Math.floor(Number(d.currentIndex) || 0)),
            updatedAtMs: Number(d.updatedAtMs) || nowMs,
          };
        }
      }
    }

    db.students[profileUsername] = {
      username: profileUsername,
      fullName: profileFullName,
      passwordHash: profilePasswordHash,
      memberId: profileMemberId || existingLocal?.memberId,
      needsSetup: false,
      unlockedStep: mergedUnlockedStep,
      kickedFlag: false,
      createdAt:
        typeof profile.createdAtIso === 'string' && profile.createdAtIso
          ? profile.createdAtIso
          : existingLocal?.createdAt || nowIso,
      lastLoginAt: nowIso,
      lastActiveAt: nowIso,
      activeExam: existingLocal?.activeExam || null,
      savedDrafts: mergedDrafts,
      firebaseUid: verified.uid,
      cloudEmail: verified.email,
    };

    const existingAttemptIds = new Set(db.attempts.map((a) => a.id));
    for (const rawAtt of incomingAttempts) {
      if (!rawAtt || typeof rawAtt !== 'object') continue;
      const att = rawAtt as ExamAttempt;
      if (
        typeof att.id === 'string' &&
        !existingAttemptIds.has(att.id) &&
        String(att.username || '').toLowerCase() === profileUsername
      ) {
        db.attempts.push({
          ...att,
          username: profileUsername,
          fullName: profileFullName,
        });
        existingAttemptIds.add(att.id);
      }
    }
    db.attempts.sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));

    saveDb();

    const { token } = createSessionToken(profileUsername, 'student');
    setSessionCookie(req, res, token);

    const loginEvent = appendActivityEvent({
      type: 'LOGGED_IN',
      username: profileUsername,
      fullName: profileFullName,
      detail: 'Masuk & memulihkan akun permanen dari Cloud',
    });
    broadcastActivityEvent(loginEvent);

    res.json({
      token,
      user: {
        username: profileUsername,
        fullName: profileFullName,
        role: 'student',
        unlockedStep: mergedUnlockedStep,
        firebaseUid: verified.uid,
        cloudEmail: verified.email,
      },
    });
  });

  // First-Run Admin Claim (only when ADMIN_PASSWORD env is unset and no admin exists yet)
  app.post('/api/auth/admin/claim', (req, res) => {
    const envAdmin = getEnvAdminCredentials();
    const db = getDb();
    if (envAdmin || db.admin) {
      res.status(403).json({ error: 'Akun Host Admin sudah aktif. Silakan gunakan Login Admin.' });
      return;
    }

    const username = sanitizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (username.length < 3 || password.length < 6) {
      res.status(400).json({ error: 'Username minimal 3 karakter dan Password minimal 6 karakter.' });
      return;
    }

    db.admin = {
      username,
      passwordHash: hashPassword(password),
      claimedAt: new Date().toISOString(),
    };
    saveDb();

    const { token } = createSessionToken(username, 'admin');
    setSessionCookie(req, res, token);
    res.status(201).json({
      token,
      user: {
        username,
        fullName: 'Anggi Sensei (Host)',
        role: 'admin',
        unlockedStep: 99,
      },
    });
  });

  // Admin Login
  app.post('/api/auth/admin/login', (req, res) => {
    const username = sanitizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password) {
      res.status(400).json({ error: 'Masukkan username dan password Admin.' });
      return;
    }

    const envAdmin = getEnvAdminCredentials();
    const db = getDb();

    if (envAdmin) {
      const okUser = safeEqualText(username.toLowerCase(), envAdmin.username.toLowerCase());
      const okPass = safeEqualText(password, envAdmin.password);
      if (!okUser || !okPass) {
        res.status(401).json({ error: 'Kredensial Admin tidak valid.' });
        return;
      }
      const { token } = createSessionToken(envAdmin.username, 'admin');
      setSessionCookie(req, res, token);
      res.json({
        token,
        user: {
          username: envAdmin.username,
          fullName: 'Anggi Sensei (Host)',
          role: 'admin',
          unlockedStep: 99,
        },
      });
      return;
    }

    if (!db.admin) {
      res.status(400).json({ error: 'Akun Admin belum diaktivasi. Silakan aktivasi perdana terlebih dahulu.' });
      return;
    }

    const userMatch = safeEqualText(username.toLowerCase(), db.admin.username.toLowerCase());
    const passMatch = verifyPassword(password, db.admin.passwordHash);
    if (!userMatch || !passMatch) {
      res.status(401).json({ error: 'Username atau password Admin salah.' });
      return;
    }

    const { token } = createSessionToken(db.admin.username, 'admin');
    setSessionCookie(req, res, token);
    res.json({
      token,
      user: {
        username: db.admin.username,
        fullName: 'Anggi Sensei (Host)',
        role: 'admin',
        unlockedStep: 99,
      },
    });
  });

  // Logout
  app.post('/api/auth/logout', (req, res) => {
    const { token } = extractSessionToken(req);
    if (token) {
      const check = verifySessionToken(token);
      if (check.valid) {
        revokeSession(check.payload.sid);
        if (check.payload.role === 'student') {
          const db = getDb();
          const st = db.students[check.payload.username];
          if (st) {
            const outEvent = appendActivityEvent({
              type: 'LOGGED_OUT',
              username: st.username,
              fullName: st.fullName,
              detail: 'Keluar dari sesi',
            });
            broadcastActivityEvent(outEvent);
          }
        }
      }
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Student Dashboard
  app.get('/api/student/dashboard', requireAuth('student'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const student = db.students[req.auth!.username];
    if (!student) {
      res.status(404).json({ error: 'Akun siswa tidak ditemukan.' });
      return;
    }
    student.lastActiveAt = new Date().toISOString();
    broadcastStudentUpsert(student.username);

    // Check if an active exam already expired while student was away -> auto-submit it!
    let autoSubmittedAttempt: ExamAttempt | null = null;
    const nowMs = Date.now();
    if (student.activeExam && nowMs >= student.activeExam.expiresAtMs) {
      autoSubmittedAttempt = gradeAndFinalizeExam(student.username, true);
    }

    // Also finalize or clean any expired background step drafts so progress is never silently lost
    if (student.savedDrafts && typeof student.savedDrafts === 'object') {
      let draftsChanged = false;
      for (const [stepKey, draft] of Object.entries(student.savedDrafts)) {
        const sNum = Number(stepKey);
        if (!draft || nowMs >= draft.expiresAtMs) {
          if (draft && Object.keys(draft.answers || {}).length > 0 && !student.activeExam) {
            student.activeExam = draft;
            const finalized = gradeAndFinalizeExam(student.username, true);
            if (!autoSubmittedAttempt && finalized) {
              autoSubmittedAttempt = finalized;
            }
          } else {
            delete student.savedDrafts[sNum];
            draftsChanged = true;
          }
        }
      }
      if (draftsChanged) saveDb();
    }

    // Collect active + saved non-expired drafts by stepNumber
    const draftByStep = new Map<number, ActiveExamState>();
    if (student.savedDrafts) {
      for (const draft of Object.values(student.savedDrafts)) {
        if (draft && nowMs < draft.expiresAtMs) {
          draftByStep.set(draft.stepNumber, draft);
        }
      }
    }
    if (student.activeExam && nowMs < student.activeExam.expiresAtMs) {
      draftByStep.set(student.activeExam.stepNumber, student.activeExam);
    }

    const steps = db.steps.map((step) => {
      const qCount = db.questions.filter((q) => q.stepNumber === step.stepNumber).length;
      const stepAttempts = db.attempts.filter(
        (a) => a.username === student.username && a.stepNumber === step.stepNumber,
      );
      const bestScore = stepAttempts.reduce<number | null>(
        (best, a) => (best === null || a.score > best ? a.score : best),
        null,
      );
      const latestAttempt = stepAttempts[0] || null;
      const passed = stepAttempts.some((a) => a.passed);
      const draft = draftByStep.get(step.stepNumber) || null;
      const inProgress = draft
        ? {
            attemptId: draft.attemptId,
            stepNumber: draft.stepNumber,
            answeredCount: Object.keys(draft.answers || {}).length,
            totalQuestions: qCount,
            currentIndex: Math.min(Math.max(0, draft.currentIndex || 0), Math.max(0, qCount - 1)),
            remainingSeconds: Math.max(0, Math.floor((draft.expiresAtMs - nowMs) / 1000)),
            startedAt: new Date(draft.startedAtMs).toISOString(),
            updatedAt: new Date(draft.updatedAtMs || draft.startedAtMs).toISOString(),
          }
        : null;

      return {
        ...step,
        questionCount: qCount,
        unlocked: step.stepNumber <= student.unlockedStep,
        bestScore,
        latestScore: latestAttempt ? latestAttempt.score : null,
        latestPassed: latestAttempt ? latestAttempt.passed : null,
        latestAttemptAt: latestAttempt ? latestAttempt.submittedAt : null,
        attemptCount: stepAttempts.length,
        passed,
        inProgress,
      };
    });

    const attempts = db.attempts.filter((a) => a.username === student.username);
    const activeDraft =
      student.activeExam && nowMs < student.activeExam.expiresAtMs
        ? student.activeExam
        : Array.from(draftByStep.values()).sort(
            (a, b) => (b.updatedAtMs || b.startedAtMs) - (a.updatedAtMs || a.startedAtMs),
          )[0] || null;
    const activeQCount = activeDraft
      ? db.questions.filter((q) => q.stepNumber === activeDraft.stepNumber).length
      : 0;

    res.json({
      user: {
        username: student.username,
        fullName: student.fullName,
        role: 'student',
        unlockedStep: student.unlockedStep,
        irodoriApproved: Boolean(student.irodoriApproved),
        firebaseUid: student.firebaseUid,
        cloudEmail: student.cloudEmail,
      },
      steps,
      attempts,
      activeExam: activeDraft
        ? {
            attemptId: activeDraft.attemptId,
            stepNumber: activeDraft.stepNumber,
            answeredCount: Object.keys(activeDraft.answers || {}).length,
            totalQuestions: activeQCount,
            currentIndex: Math.min(
              Math.max(0, activeDraft.currentIndex || 0),
              Math.max(0, activeQCount - 1),
            ),
            remainingSeconds: Math.max(0, Math.floor((activeDraft.expiresAtMs - nowMs) / 1000)),
            startedAt: new Date(activeDraft.startedAtMs).toISOString(),
            updatedAt: new Date(activeDraft.updatedAtMs || activeDraft.startedAtMs).toISOString(),
          }
        : null,
      autoSubmittedAttempt,
    });
  });

  // Start, Resume, or Restart Exam
  app.post('/api/exam/start', requireAuth('student'), (req: AuthenticatedRequest, res) => {
    const stepNumber = Number(req.body?.stepNumber);
    const forceRestart = Boolean(req.body?.restart);
    const db = getDb();
    const student = db.students[req.auth!.username];
    if (!student) {
      res.status(404).json({ error: 'Akun siswa tidak ditemukan.' });
      return;
    }

    if (!Number.isInteger(stepNumber) || stepNumber < 1) {
      res.status(400).json({ error: 'Nomor Step tidak valid.' });
      return;
    }

    const step = db.steps.find((s) => s.stepNumber === stepNumber);
    if (!step) {
      res.status(404).json({ error: 'Paket simulasi tidak ditemukan.' });
      return;
    }

    if (stepNumber > student.unlockedStep) {
      res.status(403).json({
        error: `Step ${stepNumber} masih terkunci. Anda wajib mencapai nilai minimal 220/250 di Step ${stepNumber - 1} terlebih dahulu.`,
      });
      return;
    }

    const stepQuestions = db.questions.filter((q) => q.stepNumber === stepNumber);
    if (stepQuestions.length === 0) {
      res.status(400).json({ error: 'Belum ada soal pada paket ini. Hubungi Anggi Sensei untuk mengunggah soal.' });
      return;
    }

    const now = Date.now();
    if (!student.savedDrafts || typeof student.savedDrafts !== 'object') {
      student.savedDrafts = {};
    }

    // If student has an expired active exam, finalize it first
    if (student.activeExam && now >= student.activeExam.expiresAtMs) {
      gradeAndFinalizeExam(student.username, true);
    }

    // Preserve active exam from another step as a saved draft instead of losing it
    if (
      student.activeExam &&
      student.activeExam.stepNumber !== stepNumber &&
      now < student.activeExam.expiresAtMs
    ) {
      student.savedDrafts[student.activeExam.stepNumber] = student.activeExam;
    }

    // Check existing non-expired draft for target step
    let existingForStep: ActiveExamState | null = null;
    if (!forceRestart) {
      if (
        student.activeExam &&
        student.activeExam.stepNumber === stepNumber &&
        now < student.activeExam.expiresAtMs
      ) {
        existingForStep = student.activeExam;
      } else if (
        student.savedDrafts[stepNumber] &&
        now < student.savedDrafts[stepNumber].expiresAtMs
      ) {
        existingForStep = student.savedDrafts[stepNumber];
      }
    }

    let startedFresh = false;
    let activeState: ActiveExamState;
    if (existingForStep) {
      activeState = existingForStep;
      student.activeExam = activeState;
      student.savedDrafts[stepNumber] = activeState;
      student.lastActiveAt = new Date(now).toISOString();
      saveDb();
    } else {
      const durationMs = (step.durationMinutes || 60) * 60 * 1000;
      activeState = {
        attemptId: crypto.randomUUID(),
        stepNumber,
        startedAtMs: now,
        expiresAtMs: now + durationMs,
        answers: {},
        flagged: [],
        audioPlayCounts: {},
        currentIndex: 0,
        updatedAtMs: now,
      };
      student.activeExam = activeState;
      student.savedDrafts[stepNumber] = activeState;
      student.lastActiveAt = new Date(now).toISOString();
      startedFresh = true;
      saveDb();
    }

    if (startedFresh) {
      const startEvent = appendActivityEvent({
        type: 'EXAM_STARTED',
        username: student.username,
        fullName: student.fullName,
        stepNumber,
        detail: forceRestart
          ? `Mengulang Step ${stepNumber} dari awal`
          : `Mulai mengerjakan Step ${stepNumber}`,
      });
      broadcastActivityEvent(startEvent);
    } else {
      broadcastStudentUpsert(student.username);
    }

    const previousStepAttempts = db.attempts.filter(
      (a) => a.username === student.username && a.stepNumber === stepNumber,
    ).length;
    const remainingSeconds = Math.max(0, Math.floor((activeState.expiresAtMs - Date.now()) / 1000));

    res.json({
      step,
      attemptId: activeState.attemptId,
      attemptNumber: previousStepAttempts + 1,
      remainingSeconds,
      expiresAtMs: activeState.expiresAtMs,
      answers: activeState.answers,
      flagged: activeState.flagged,
      audioPlayCounts: activeState.audioPlayCounts,
      currentIndex: Math.min(
        Math.max(0, activeState.currentIndex || 0),
        Math.max(0, stepQuestions.length - 1),
      ),
      questions: stepQuestions.map(toPublicQuestion),
    });
  });

  // Sync Exam Progress + Heartbeat (checks timer & kick status)
  app.post('/api/exam/sync', requireAuth('student'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const student = db.students[req.auth!.username];
    if (!student || !student.activeExam) {
      res.status(404).json({ error: 'Sesi ujian tidak aktif.' });
      return;
    }

    const nowMs = Date.now();
    if (nowMs >= student.activeExam.expiresAtMs) {
      const attempt = gradeAndFinalizeExam(student.username, true);
      res.json({ expired: true, attempt });
      return;
    }

    if (req.body?.answers && typeof req.body.answers === 'object') {
      const cleanAnswers: Record<string, number> = {};
      for (const [k, v] of Object.entries(req.body.answers)) {
        if (typeof v === 'number' && v >= 0 && v <= 3) {
          cleanAnswers[k] = v;
        }
      }
      student.activeExam.answers = cleanAnswers;
    }

    if (Array.isArray(req.body?.flagged)) {
      student.activeExam.flagged = req.body.flagged.filter(
        (item: unknown): item is string => typeof item === 'string',
      );
    }

    if (req.body?.audioPlayCounts && typeof req.body.audioPlayCounts === 'object') {
      const cleanCounts: Record<string, number> = {};
      for (const [k, v] of Object.entries(req.body.audioPlayCounts)) {
        if (typeof v === 'number' && v >= 0) {
          cleanCounts[k] = v;
        }
      }
      student.activeExam.audioPlayCounts = cleanCounts;
    }

    if (typeof req.body?.currentIndex === 'number' && Number.isFinite(req.body.currentIndex)) {
      student.activeExam.currentIndex = Math.max(0, Math.floor(req.body.currentIndex));
    }

    student.activeExam.updatedAtMs = nowMs;
    if (!student.savedDrafts || typeof student.savedDrafts !== 'object') {
      student.savedDrafts = {};
    }
    student.savedDrafts[student.activeExam.stepNumber] = student.activeExam;

    student.lastActiveAt = new Date(nowMs).toISOString();
    saveDb();
    broadcastStudentUpsert(student.username);
    res.json({
      expired: false,
      savedAt: new Date(nowMs).toISOString(),
      remainingSeconds: Math.max(0, Math.floor((student.activeExam.expiresAtMs - Date.now()) / 1000)),
    });
  });

  app.get('/api/exam/heartbeat', requireAuth('student'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const student = db.students[req.auth!.username];
    if (!student || !student.activeExam) {
      res.json({ active: false, remainingSeconds: 0 });
      return;
    }
    if (Date.now() >= student.activeExam.expiresAtMs) {
      const attempt = gradeAndFinalizeExam(student.username, true);
      res.json({ active: false, expired: true, attempt });
      return;
    }
    res.json({
      active: true,
      expired: false,
      remainingSeconds: Math.max(0, Math.floor((student.activeExam.expiresAtMs - Date.now()) / 1000)),
    });
  });

  // Submit Exam (manual or auto-submit at 00:00)
  app.post('/api/exam/submit', requireAuth('student'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const student = db.students[req.auth!.username];
    if (!student || !student.activeExam) {
      res.status(404).json({ error: 'Tidak ada sesi ujian aktif untuk disubmit.' });
      return;
    }

    if (req.body?.answers && typeof req.body.answers === 'object') {
      const cleanAnswers: Record<string, number> = {};
      for (const [k, v] of Object.entries(req.body.answers)) {
        if (typeof v === 'number' && v >= 0 && v <= 3) {
          cleanAnswers[k] = v;
        }
      }
      student.activeExam.answers = cleanAnswers;
    }

    const autoSubmitted = Boolean(req.body?.autoSubmitted) || Date.now() >= student.activeExam.expiresAtMs;
    const attempt = gradeAndFinalizeExam(student.username, autoSubmitted);
    res.json({
      attempt,
      unlockedStep: student.unlockedStep,
    });
  });

  // ==================== ADMIN ROUTES (ANGGI SENSEI) ====================
  app.get('/api/admin/overview', requireAuth('admin'), (_req, res) => {
    const db = getDb();
    const students = buildAllStudentSummaries(db);

    res.json({
      students,
      steps: db.steps,
      questions: db.questions,
      recentAttempts: db.attempts.slice(0, 40),
      activityLog: (db.activityLog || []).slice(0, 40),
    });
  });

  // Lightweight live-sync endpoint (students + activity feed only, no heavy question bank)
  app.get('/api/admin/live-sync', requireAuth('admin'), (_req, res) => {
    const db = getDb();
    res.json({
      students: buildAllStudentSummaries(db),
      activityLog: (db.activityLog || []).slice(0, 40),
    });
  });

  // Server-Sent Events (SSE) push stream over HTTPS (works through every proxy & mobile browser)
  app.get('/api/admin/stream', requireAuth('admin'), (_req, res) => {
    registerAdminSseClient(res);
  });

  // Admin Cloud Sync: merge all permanent Firestore student accounts & history into live server
  app.post('/api/admin/cloud-sync', requireAuth('admin'), (req, res) => {
    const bundles = Array.isArray(req.body?.bundles) ? req.body.bundles : [];
    const deletedMemberIds = Array.isArray(req.body?.deletedMemberIds)
      ? req.body.deletedMemberIds.filter((x: unknown): x is string => typeof x === 'string')
      : [];

    const db = getDb();
    if (!Array.isArray(db.deletedSeededMemberIds)) {
      db.deletedSeededMemberIds = [];
    }
    for (const mId of deletedMemberIds) {
      if (!db.deletedSeededMemberIds.includes(mId)) {
        db.deletedSeededMemberIds.push(mId);
      }
      for (const [k, st] of Object.entries(db.students)) {
        if (st.memberId === mId && st.needsSetup) {
          delete db.students[k];
        }
      }
    }

    const nowMs = Date.now();
    const existingAttemptIds = new Set(db.attempts.map((a) => a.id));
    let mergedCount = 0;

    for (const b of bundles) {
      const p = b?.profile;
      if (!p || typeof p.username !== 'string' || typeof p.fullName !== 'string') continue;
      const uname = sanitizeUsername(p.username).toLowerCase();
      if (!uname) continue;

      const memberId = typeof p.memberId === 'string' ? p.memberId.trim() : '';
      if (memberId && db.deletedSeededMemberIds.includes(memberId)) continue;

      // Remove unactivated placeholder if member already activated in cloud
      for (const [k, st] of Object.entries(db.students)) {
        if (
          st.needsSetup &&
          ((memberId && st.memberId === memberId) ||
            normalizeMemberName(st.fullName) === normalizeMemberName(p.fullName))
        ) {
          delete db.students[k];
        }
      }

      const existing = db.students[uname];
      const cloudStep = Math.max(1, Math.min(30, Math.floor(Number(p.unlockedStep) || 1)));
      const mergedDrafts: Record<number, ActiveExamState> = { ...(existing?.savedDrafts || {}) };
      if (b?.drafts && typeof b.drafts === 'object') {
        for (const rawD of Object.values(b.drafts)) {
          const d = rawD as ActiveExamState;
          if (d && typeof d.attemptId === 'string' && typeof d.expiresAtMs === 'number' && d.expiresAtMs > nowMs) {
            const localD = mergedDrafts[d.stepNumber];
            if (!localD || (d.updatedAtMs || 0) >= (localD.updatedAtMs || 0)) {
              mergedDrafts[d.stepNumber] = d;
            }
          }
        }
      }

      db.students[uname] = {
        username: uname,
        fullName: p.fullName,
        passwordHash: existing?.passwordHash || String(p.passwordHash || ''),
        memberId: memberId || existing?.memberId,
        needsSetup: false,
        unlockedStep: Math.max(cloudStep, existing?.unlockedStep || 1),
        kickedFlag: existing?.kickedFlag || false,
        createdAt: existing?.createdAt || p.createdAtIso || new Date().toISOString(),
        lastLoginAt: existing?.lastLoginAt || p.lastLoginAt || null,
        lastActiveAt: existing?.lastActiveAt || p.lastActiveAt || null,
        activeExam: existing?.activeExam || null,
        savedDrafts: mergedDrafts,
        firebaseUid: String(p.uid || '') || existing?.firebaseUid,
        cloudEmail: String(p.email || '') || existing?.cloudEmail,
      };
      mergedCount += 1;

      if (Array.isArray(b?.attempts)) {
        for (const att of b.attempts) {
          if (att && typeof att.id === 'string' && !existingAttemptIds.has(att.id)) {
            db.attempts.push({ ...att, username: uname, fullName: p.fullName });
            existingAttemptIds.add(att.id);
          }
        }
      }
    }

    db.attempts.sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));
    saveDb();
    res.json({
      ok: true,
      mergedCount,
      students: buildAllStudentSummaries(db),
    });
  });

  app.post('/api/admin/students', requireAuth('admin'), (req, res) => {
    const username = sanitizeUsername(req.body?.username).toLowerCase();
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const unlockedStep = Math.max(1, Number(req.body?.unlockedStep) || 1);

    if (username.length < 3 || !/^[a-zA-Z0-9_.-]+$/.test(username)) {
      res.status(400).json({ error: 'Username harus minimal 3 karakter (huruf, angka, titik, garis bawah).' });
      return;
    }
    if (fullName.length < 2) {
      res.status(400).json({ error: 'Nama lengkap siswa harus diisi.' });
      return;
    }
    if (password.length < 4) {
      res.status(400).json({ error: 'Password minimal 4 karakter.' });
      return;
    }

    const db = getDb();
    if (db.students[username]) {
      res.status(409).json({ error: 'Username sudah terdaftar.' });
      return;
    }

    const passwordHash = hashPassword(password);
    db.students[username] = {
      username,
      fullName,
      passwordHash,
      unlockedStep,
      kickedFlag: false,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
      lastActiveAt: null,
      activeExam: null,
    };
    saveDb();
    const createdEv = appendActivityEvent({
      type: 'CREATED_BY_ADMIN',
      username,
      fullName,
      detail: `Akun ditambahkan oleh Host (Step ${unlockedStep})`,
    });
    broadcastActivityEvent(createdEv);
    res.status(201).json({ ok: true, passwordHash });
  });

  app.post('/api/admin/students/:username/reset-password', requireAuth('admin'), (req, res) => {
    const username = sanitizeUsername(req.params.username).toLowerCase();
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 4) {
      res.status(400).json({ error: 'Password baru minimal 4 karakter.' });
      return;
    }

    const db = getDb();
    const student = db.students[username];
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    if (student.needsSetup) {
      res.status(400).json({
        error: 'Member ini belum mengaktivasi akun. Minta member membuat username & password di tab Aktivasi Member.',
      });
      return;
    }

    const passwordHash = hashPassword(newPassword);
    student.passwordHash = passwordHash;
    saveDb();
    res.json({
      ok: true,
      message: `Password untuk ${student.fullName} berhasil direset.`,
      passwordHash,
      firebaseUid: student.firebaseUid || null,
    });
  });

  app.post('/api/admin/students/:username/kick', requireAuth('admin'), (req, res) => {
    const username = sanitizeUsername(req.params.username).toLowerCase();
    const db = getDb();
    const student = db.students[username];
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }

    const kickReason = 'Anda dikeluarkan dari sesi simulasi oleh Host (Anggi Sensei).';
    student.kickedFlag = true;
    student.activeExam = null;
    saveDb();
    kickUserSessions(username, kickReason);
    pushKickToStudent(username, kickReason);
    const kickEv = appendActivityEvent({
      type: 'KICKED',
      username,
      fullName: student.fullName,
      detail: 'Dikeluarkan dari sesi oleh Host',
    });
    broadcastActivityEvent(kickEv);
    res.json({ ok: true, message: `Peserta ${student.fullName} telah dikeluarkan dari sesi simulasi.` });
  });

  app.post('/api/admin/students/:username/step', requireAuth('admin'), (req, res) => {
    const username = sanitizeUsername(req.params.username).toLowerCase();
    const unlockedStep = Number(req.body?.unlockedStep);
    const db = getDb();
    const maxAllowedStep = Math.max(12, ...db.steps.map((s) => s.stepNumber));
    if (!Number.isInteger(unlockedStep) || unlockedStep < 1 || unlockedStep > maxAllowedStep) {
      res.status(400).json({ error: `Akses Step harus bilangan bulat 1 sampai ${maxAllowedStep}.` });
      return;
    }

    const student = db.students[username];
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }

    student.unlockedStep = unlockedStep;
    saveDb();
    broadcastStudentUpsert(username);
      res.json({
        ok: true,
        unlockedStep,
        firebaseUid: student.firebaseUid || null,
        message: `Akses Step untuk ${student.fullName} diatur ke Step ${unlockedStep}.`,
      });
    });

  app.post('/api/admin/students/:username/irodori-access', requireAuth('admin'), (req, res) => {
    const rawParam = sanitizeUsername(req.params.username).toLowerCase();
    const approved = Boolean(req.body?.approved);
    const db = getDb();

    if (rawParam === '__all__') {
      for (const st of Object.values(db.students)) {
        st.irodoriApproved = approved;
      }
      saveDb();
      res.json({
        ok: true,
        irodoriApproved: approved,
        message: approved
          ? 'Akses menu いろどり dibuka untuk seluruh peserta.'
          : 'Akses menu いろどり dikunci untuk seluruh peserta.',
      });
      return;
    }

    const student = db.students[rawParam];
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }

    student.irodoriApproved = approved;
    saveDb();
    broadcastStudentUpsert(rawParam);
    res.json({
      ok: true,
      irodoriApproved: approved,
      message: approved
        ? `Akses menu いろどり telah disetujui untuk ${student.fullName}.`
        : `Akses menu いろどり untuk ${student.fullName} telah dikunci kembali.`,
    });
  });

  app.delete('/api/admin/students/:username', requireAuth('admin'), (req, res) => {
    const username = sanitizeUsername(req.params.username).toLowerCase();
    const db = getDb();
    const student = db.students[username];
    if (!student) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    const deletedMeta = {
      username: student.username,
      firebaseUid: student.firebaseUid || null,
      memberId: student.memberId || null,
    };
    if (student.memberId) {
      if (!Array.isArray(db.deletedSeededMemberIds)) {
        db.deletedSeededMemberIds = [];
      }
      if (!db.deletedSeededMemberIds.includes(student.memberId)) {
        db.deletedSeededMemberIds.push(student.memberId);
      }
    }
    deleteUserSessions(username);
    pushKickToStudent(username, 'Akun Anda telah dihapus oleh Host (Anggi Sensei).');
    delete db.students[username];
    saveDb();
    broadcastStudentDeleted(username);
    res.json({ ok: true, deleted: deletedMeta });
  });

  // Step / Package Management
  app.post('/api/admin/steps', requireAuth('admin'), (req, res) => {
    const db = getDb();
    const nextNumber =
      Number(req.body?.stepNumber) ||
      (db.steps.length > 0 ? Math.max(...db.steps.map((s) => s.stepNumber)) + 1 : 1);
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim()
        : `Step ${nextNumber} — Paket Simulasi JFT-Basic`;
    const subtitle =
      typeof req.body?.subtitle === 'string' && req.body.subtitle.trim()
        ? req.body.subtitle.trim()
        : `Terbuka setelah lulus Step ${nextNumber - 1} (≥ 220/250)`;
    const durationMinutes = Math.max(5, Math.min(180, Number(req.body?.durationMinutes) || 60));
    const passingScore = Math.max(220, Math.min(250, Number(req.body?.passingScore) || 220));

    const existing = db.steps.find((s) => s.stepNumber === nextNumber);
    if (existing) {
      existing.title = title;
      existing.subtitle = subtitle;
      existing.durationMinutes = durationMinutes;
      existing.passingScore = passingScore;
    } else {
      db.steps.push({
        stepNumber: nextNumber,
        title,
        subtitle,
        durationMinutes,
        passingScore,
        maxScore: 250,
      });
      db.steps.sort((a, b) => a.stepNumber - b.stepNumber);
    }
    saveDb();
    res.status(201).json({ ok: true, steps: db.steps });
  });

  // Upload high-res original Image or Audio file
  app.post('/api/admin/upload-media', requireAuth('admin'), (req, res) => {
    const filename = typeof req.body?.filename === 'string' ? req.body.filename : '';
    const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';
    if (!filename || !dataBase64) {
      res.status(400).json({ error: 'File media dan nama file wajib disertakan.' });
      return;
    }

    const ext = path.extname(filename).toLowerCase();
    if (!ALLOWED_MEDIA_EXT[ext]) {
      res.status(400).json({
        error: 'Format file tidak didukung. Gunakan PDF untuk dokumen, JPG/PNG/WEBP untuk gambar, atau MP3/WAV/M4A/OGG/WEBM untuk audio.',
      });
      return;
    }

    const base64Body = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
    const buffer = Buffer.from(base64Body, 'base64');
    if (buffer.length === 0 || buffer.length > 20 * 1024 * 1024) {
      res.status(400).json({ error: 'Ukuran file maksimal 20 MB.' });
      return;
    }

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }

    const safeName = `${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, safeName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Path file tidak valid.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({
      url: `/api/media/${safeName}`,
      mimeType: ALLOWED_MEDIA_EXT[ext],
      bytes: buffer.length,
    });
  });

  // Add Single Question
  app.post('/api/admin/questions', requireAuth('admin'), (req, res) => {
    const q = req.body;
    const stepNumber = Number(q?.stepNumber ?? q?.step) || 1;
    const section = normalizeSection(q?.section);
    const promptJp = typeof (q?.promptJp ?? q?.questionText) === 'string' ? String(q.promptJp ?? q.questionText).trim() : '';
    const highlightTargets = parseHighlightTargets(q?.highlightTargets);
    const options: string[] = Array.isArray(q?.options)
      ? q.options.map((o: unknown) =>
          typeof o === 'object' && o !== null && 'text' in o ? String((o as { text: unknown }).text).trim() : String(o).trim(),
        )
      : [];
    const optionImages: (string | null)[] | undefined = Array.isArray(q?.optionImages)
      ? q.optionImages.map((img: unknown) => sanitizeMediaUrl(img) ?? null)
      : undefined;
    const correctIndex = Number(q?.correctIndex);
    const explanation = typeof q?.explanation === 'string' ? q.explanation.trim() : '';

    if (
      !promptJp ||
      options.length < 2 ||
      options.length > 4 ||
      options.some((o, idx) => !o && !optionImages?.[idx])
    ) {
      res.status(400).json({ error: 'Teks soal dan pilihan jawaban (minimal 2, maksimal 4) wajib diisi.' });
      return;
    }
    if (Number.isNaN(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
      res.status(400).json({ error: 'Kunci jawaban tidak sesuai dengan jumlah pilihan.' });
      return;
    }
    if (!explanation) {
      res.status(400).json({ error: 'Penjelasan konkret jawaban wajib diisi untuk evaluasi siswa.' });
      return;
    }

    const wrongReasons: Record<string, string> | undefined =
      q?.wrongReasons && typeof q.wrongReasons === 'object'
        ? Object.fromEntries(
            Object.entries(q.wrongReasons as Record<string, unknown>)
              .filter(([, val]) => typeof val === 'string' && val.trim().length > 0)
              .map(([k, val]) => [k.toUpperCase(), String(val).trim()]),
          )
        : undefined;

    const db = getDb();
    const newQuestion: Question = {
      id: `q-${crypto.randomUUID().slice(0, 8)}`,
      stepNumber,
      section,
      points: Number(q?.points) > 0 ? Number(q.points) : undefined,
      promptJp,
      highlightTargets,
      options,
      optionImages: optionImages && optionImages.some(Boolean) ? optionImages : undefined,
      correctIndex,
      explanation,
      wrongReasons: wrongReasons && Object.keys(wrongReasons).length > 0 ? wrongReasons : undefined,
      optionExplanations:
        Array.isArray(q?.optionExplanations) && q.optionExplanations.length === options.length
          ? q.optionExplanations.map((v: unknown) => String(v || ''))
          : undefined,
      imageUrl: sanitizeMediaUrl(q?.imageUrl),
      imageQualityMode: 'original_hd',
      audioUrl: sanitizeMediaUrl(q?.audioUrl),
      audioScriptJp: typeof q?.audioScriptJp === 'string' && q.audioScriptJp.trim() ? q.audioScriptJp.trim() : undefined,
      maxAudioPlays: Number(q?.maxAudioPlays) > 0 ? Number(q.maxAudioPlays) : undefined,
    };

    db.questions.push(newQuestion);
    saveDb();
    res.status(201).json({ ok: true, question: newQuestion });
  });

  // Update Existing Question (for Admin inspection & fixes across all Steps)
  app.put('/api/admin/questions/:id', requireAuth('admin'), (req, res) => {
    const id = String(req.params.id || '');
    const db = getDb();
    const existingIdx = db.questions.findIndex((item) => item.id === id);
    if (existingIdx < 0) {
      res.status(404).json({ error: 'Soal tidak ditemukan.' });
      return;
    }

    const existing = db.questions[existingIdx];
    const q = req.body || {};
    const stepNumber = Number(q?.stepNumber ?? existing.stepNumber) || existing.stepNumber;
    const section = q?.section !== undefined ? normalizeSection(q.section) : existing.section;
    const promptJp =
      typeof q?.promptJp === 'string' ? q.promptJp.trim() : existing.promptJp;
    const highlightTargets =
      q?.highlightTargets !== undefined
        ? parseHighlightTargets(q.highlightTargets)
        : existing.highlightTargets;

    const options: string[] = Array.isArray(q?.options)
      ? q.options.map((o: unknown) => String(o ?? '').trim())
      : existing.options;
    const optionImages: (string | null)[] | undefined =
      q?.optionImages !== undefined
        ? Array.isArray(q.optionImages)
          ? q.optionImages.map((img: unknown) => sanitizeMediaUrl(img) ?? null)
          : undefined
        : existing.optionImages;
    const correctIndex =
      q?.correctIndex !== undefined ? Number(q.correctIndex) : existing.correctIndex;
    const explanation =
      typeof q?.explanation === 'string' ? q.explanation.trim() : existing.explanation;

    if (
      !promptJp ||
      options.length < 2 ||
      options.length > 4 ||
      options.some((o, idx) => !o && !optionImages?.[idx])
    ) {
      res.status(400).json({ error: 'Teks soal dan pilihan jawaban (minimal 2, maksimal 4) wajib diisi.' });
      return;
    }
    if (Number.isNaN(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
      res.status(400).json({ error: 'Kunci jawaban tidak sesuai dengan jumlah pilihan.' });
      return;
    }
    if (!explanation) {
      res.status(400).json({ error: 'Penjelasan jawaban wajib diisi.' });
      return;
    }

    const wrongReasons: Record<string, string> | undefined =
      q?.wrongReasons !== undefined
        ? q.wrongReasons && typeof q.wrongReasons === 'object'
          ? Object.fromEntries(
              Object.entries(q.wrongReasons as Record<string, unknown>)
                .filter(([, val]) => typeof val === 'string' && val.trim().length > 0)
                .map(([k, val]) => [k.toUpperCase(), String(val).trim()]),
            )
          : undefined
        : existing.wrongReasons;

    const updated: Question = {
      ...existing,
      stepNumber,
      section,
      points: q?.points !== undefined ? (Number(q.points) > 0 ? Number(q.points) : undefined) : existing.points,
      promptJp,
      promptId: undefined,
      highlightTargets,
      options,
      optionImages: optionImages && optionImages.some(Boolean) ? optionImages : undefined,
      correctIndex,
      explanation,
      wrongReasons: wrongReasons && Object.keys(wrongReasons).length > 0 ? wrongReasons : undefined,
      imageUrl: q?.imageUrl !== undefined ? sanitizeMediaUrl(q.imageUrl) : existing.imageUrl,
      audioUrl: q?.audioUrl !== undefined ? sanitizeMediaUrl(q.audioUrl) : existing.audioUrl,
      audioScriptJp:
        q?.audioScriptJp !== undefined
          ? typeof q.audioScriptJp === 'string' && q.audioScriptJp.trim()
            ? q.audioScriptJp.trim()
            : undefined
          : existing.audioScriptJp,
      maxAudioPlays:
        q?.maxAudioPlays !== undefined
          ? Number(q.maxAudioPlays) > 0
            ? Number(q.maxAudioPlays)
            : undefined
          : existing.maxAudioPlays,
    };

    db.questions[existingIdx] = updated;
    saveDb();
    res.json({ ok: true, question: updated });
  });

  // Bulk Import Questions (Supports both { examMetadata, questions } JSON schema and flat arrays)
  app.post('/api/admin/questions/import', requireAuth('admin'), (req, res) => {
    const db = getDb();
    const examMetadata = req.body?.examMetadata;
    const defaultStep = Number(examMetadata?.step ?? req.body?.stepNumber ?? req.body?.chapter) || 1;
    const items = Array.isArray(req.body?.questions)
      ? req.body.questions
      : Array.isArray(req.body?.items)
        ? req.body.items
        : Array.isArray(req.body)
          ? req.body
          : [];

    if (items.length === 0) {
      res.status(400).json({ error: 'Tidak ada data soal yang dikirim untuk diimpor.' });
      return;
    }

    // If examMetadata is provided, upsert Step metadata cleanly
    if (examMetadata && typeof examMetadata === 'object') {
      const stepNum = Number(examMetadata.step) || defaultStep;
      const existingStep = db.steps.find((s) => s.stepNumber === stepNum);
      const stepTitle =
        typeof examMetadata.title === 'string' && examMetadata.title.trim()
          ? examMetadata.title.trim()
          : `Step ${stepNum} — Simulasi JFT-Basic`;
      const durationMinutes =
        Number(examMetadata.durationMinutes) > 0 ? Number(examMetadata.durationMinutes) : 60;
      const passingScore =
        Number(examMetadata.passingScore) > 0 ? Number(examMetadata.passingScore) : 220;
      const maxScore = Number(examMetadata.maxScore) > 0 ? Number(examMetadata.maxScore) : 250;

      if (existingStep) {
        existingStep.title = stepTitle;
        existingStep.durationMinutes = durationMinutes;
        existingStep.passingScore = passingScore;
        existingStep.maxScore = maxScore;
      } else {
        db.steps.push({
          stepNumber: stepNum,
          title: stepTitle,
          subtitle: `Diunggah oleh ${examMetadata.author || 'Anggi Sensei'}`,
          durationMinutes,
          passingScore,
          maxScore,
        });
        db.steps.sort((a, b) => a.stepNumber - b.stepNumber);
      }
    }

    const keyMap: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
    let importedCount = 0;

    for (const raw of items) {
      if (!raw || typeof raw !== 'object') continue;
      const promptJp = String(raw.questionText ?? raw.promptJp ?? raw.titleJp ?? '').trim();
      const promptId =
        typeof raw.promptId === 'string'
          ? raw.promptId.trim()
          : typeof raw.meaningId === 'string'
            ? raw.meaningId.trim()
            : '';

      // Support both [{ key: "A", text: "...", imageUrl?: "..." }] and ["...", "..."]
      let options: string[] = [];
      let optionImages: (string | null)[] | undefined = Array.isArray(raw.optionImages)
        ? raw.optionImages.map((img: unknown) => sanitizeMediaUrl(img) ?? null)
        : undefined;
      const keyOrder = ['A', 'B', 'C', 'D'];
      if (Array.isArray(raw.options)) {
        if (
          raw.options.length >= 2 &&
          raw.options.length <= 4 &&
          typeof raw.options[0] === 'object' &&
          raw.options[0] !== null &&
          ('text' in raw.options[0] || 'imageUrl' in raw.options[0])
        ) {
          const byKey = new Map<string, { text: string; imageUrl: string | null }>();
          raw.options.forEach(
            (opt: { key?: unknown; text?: unknown; imageUrl?: unknown }, idx: number) => {
              const k = typeof opt.key === 'string' ? opt.key.trim().toUpperCase() : keyOrder[idx];
              byKey.set(k, {
                text: String(opt.text ?? '').trim(),
                imageUrl: sanitizeMediaUrl(opt.imageUrl) ?? null,
              });
            },
          );
          const keysToUse = keyOrder.slice(0, raw.options.length);
          options = keysToUse.map((k) => byKey.get(k)?.text || '');
          const imgList = keysToUse.map((k) => byKey.get(k)?.imageUrl ?? null);
          if (imgList.some(Boolean)) optionImages = imgList;
        } else {
          options = raw.options.map((o: unknown) => String(o ?? '').trim());
        }
      }

      let correctIndex = Number(raw.correctIndex);
      if (Number.isNaN(correctIndex) && typeof raw.correctAnswer === 'string') {
        const mapped = keyMap[raw.correctAnswer.trim().toUpperCase()];
        if (typeof mapped === 'number') correctIndex = mapped;
      }

      if (
        !promptJp ||
        options.length < 2 ||
        options.length > 4 ||
        options.some((o, idx) => !o && !optionImages?.[idx]) ||
        Number.isNaN(correctIndex)
      ) {
        continue;
      }

      const clampedCorrect = Math.max(0, Math.min(options.length - 1, correctIndex));
      const section = normalizeSection(raw.section);
      const stepNumber = Number(raw.step ?? raw.stepNumber ?? raw.chapter) || defaultStep;

      const evalObj = raw.evaluation && typeof raw.evaluation === 'object' ? raw.evaluation : null;
      const explanation =
        String(evalObj?.correctExplanation ?? raw.explanation ?? '').trim() ||
        `Jawaban yang benar adalah pilihan ${keyOrder[clampedCorrect]}.`;

      const wrongReasonsObj: Record<string, string> = {};
      if (evalObj?.wrongReasons && typeof evalObj.wrongReasons === 'object') {
        for (const [k, val] of Object.entries(evalObj.wrongReasons as Record<string, unknown>)) {
          if (typeof val === 'string' && val.trim()) {
            wrongReasonsObj[k.trim().toUpperCase()] = val.trim();
          }
        }
      } else if (raw.wrongReasons && typeof raw.wrongReasons === 'object') {
        for (const [k, val] of Object.entries(raw.wrongReasons as Record<string, unknown>)) {
          if (typeof val === 'string' && val.trim()) {
            wrongReasonsObj[k.trim().toUpperCase()] = val.trim();
          }
        }
      }

      const optionExplanations: string[] | undefined =
        Object.keys(wrongReasonsObj).length > 0
          ? options.map((_, idx) => wrongReasonsObj[keyOrder[idx]] || '')
          : Array.isArray(raw.optionExplanations) && raw.optionExplanations.length === options.length
            ? raw.optionExplanations.map((v: unknown) => String(v || ''))
            : undefined;

      const mediaObj = raw.media && typeof raw.media === 'object' ? raw.media : null;
      const imageUrl = sanitizeMediaUrl(mediaObj?.imageUrl ?? raw.imageUrl);
      const audioUrl = sanitizeMediaUrl(mediaObj?.audioUrl ?? raw.audioUrl);
      const maxAudioPlaysRaw = mediaObj?.maxAudioPlays ?? raw.maxAudioPlays;
      const maxAudioPlays = Number(maxAudioPlaysRaw) > 0 ? Number(maxAudioPlaysRaw) : undefined;
      const imageQualityMode =
        typeof mediaObj?.imageQualityMode === 'string' ? mediaObj.imageQualityMode : 'original_hd';

      const providedId =
        typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `q-${crypto.randomUUID().slice(0, 8)}`;

      const builtQuestion: Question = {
        id: providedId,
        stepNumber,
        section,
        points: Number(raw.points) > 0 ? Number(raw.points) : undefined,
        promptJp,
        highlightTargets: parseHighlightTargets(raw.highlightTargets),
        options,
        optionImages: optionImages && optionImages.some(Boolean) ? optionImages : undefined,
        correctIndex: clampedCorrect,
        explanation,
        wrongReasons: Object.keys(wrongReasonsObj).length > 0 ? wrongReasonsObj : undefined,
        optionExplanations,
        imageUrl,
        imageQualityMode,
        audioUrl,
        audioScriptJp:
          typeof raw.audioScriptJp === 'string' && raw.audioScriptJp.trim()
            ? raw.audioScriptJp.trim()
            : undefined,
        maxAudioPlays,
      };

      const existingIdx = db.questions.findIndex((q) => q.id === builtQuestion.id);
      if (existingIdx >= 0) {
        db.questions[existingIdx] = builtQuestion;
      } else {
        db.questions.push(builtQuestion);
      }
      importedCount += 1;
    }

    saveDb();
    res.status(201).json({ ok: true, importedCount });
  });

  app.delete('/api/admin/questions/:id', requireAuth('admin'), (req, res) => {
    const id = String(req.params.id);
    const db = getDb();
    const before = db.questions.length;
    db.questions = db.questions.filter((q) => q.id !== id);
    if (db.questions.length === before) {
      res.status(404).json({ error: 'Soal tidak ditemukan.' });
      return;
    }
    saveDb();
    res.json({ ok: true });
  });

  function streamMediaWithRange(
    filePath: string,
    contentType: string,
    req: express.Request,
    res: express.Response,
  ): void {
    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      if (Number.isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
        res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const chunksize = end - start + 1;
      const stream = fs.createReadStream(filePath, { start, end });
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
      });
      stream.pipe(res);
    } else {
      res.writeHead(200, {
        'Accept-Ranges': 'bytes',
        'Content-Length': fileSize,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(filePath).pipe(res);
    }
  }

  // Canonical alias map for identical shared Chokai listening passages (saves ~12MB without losing any audio)
  const SHARED_CHOKAI_AUDIO_ALIASES: Record<string, string> = {
    'step1/audio/chokai_06.mp3': 'step1/audio/chokai_05.mp3',
    'step2/audio/chokai_08.mp3': 'step2/audio/chokai_07.mp3',
    'step2/audio/chokai_10.mp3': 'step2/audio/chokai_09.mp3',
    'step2/audio/chokai_12.mp3': 'step2/audio/chokai_11.mp3',
    'step3/audio/chokai_06.mp3': 'step3/audio/chokai_05.mp3',
    'step3/audio/chokai_08.mp3': 'step3/audio/chokai_07.mp3',
    'step3/audio/chokai_10.mp3': 'step3/audio/chokai_09.mp3',
    'step4/audio/chokai_04.mp3': 'step4/audio/chokai_03.mp3',
    'step4/audio/chokai_07.mp3': 'step4/audio/chokai_06.mp3',
    'step4/audio/chokai_09.mp3': 'step4/audio/chokai_08.mp3',
    'step4/audio/chokai_11.mp3': 'step4/audio/chokai_10.mp3',
    'step5/audio/chokai_05.mp3': 'step5/audio/chokai_04.mp3',
    'step5/audio/chokai_07.mp3': 'step5/audio/chokai_06.mp3',
    'step5/audio/chokai_09.mp3': 'step5/audio/chokai_08.mp3',
    'step5/audio/chokai_10.mp3': 'step5/audio/chokai_08.mp3',
    'step6/audio/chokai_04.mp3': 'step6/audio/chokai_03.mp3',
    'step6/audio/chokai_06.mp3': 'step6/audio/chokai_05.mp3',
    'step6/audio/chokai_07.mp3': 'step6/audio/chokai_05.mp3',
    'step6/audio/chokai_08.mp3': 'step6/audio/chokai_05.mp3',
    'step6/audio/chokai_10.mp3': 'step4/audio/chokai_10.mp3',
    'step6/audio/chokai_11.mp3': 'step4/audio/chokai_10.mp3',
    'step7/audio/chokai_06.mp3': 'step7/audio/chokai_05.mp3',
    'step7/audio/chokai_09.mp3': 'step7/audio/chokai_08.mp3',
    'step7/audio/chokai_12.mp3': 'step7/audio/chokai_11.mp3',
    'step9/audio/chokai_06.mp3': 'step9/audio/chokai_05.mp3',
    'step9/audio/chokai_09.mp3': 'step9/audio/chokai_08.mp3',
    'step10/audio/chokai_08.mp3': 'step10/audio/chokai_07.mp3',
    'step10/audio/chokai_10.mp3': 'step10/audio/chokai_09.mp3',
    'step10/audio/chokai_13.mp3': 'step10/audio/chokai_12.mp3',
    'step10/audio/chokai_15.mp3': 'step10/audio/chokai_14.mp3',
    'step11/audio/chokai_03.mp3': 'step11/audio/chokai_02.mp3',
    'step12/audio/chokai_06.mp3': 'step12/audio/chokai_05.mp3',
    'step12/audio/chokai_09.mp3': 'step4/audio/chokai_08.mp3',
    'step12/audio/chokai_10.mp3': 'step4/audio/chokai_08.mp3',
  };

  // Serve Step 1-N Original Chokai audio files (MP3/WAV/M4A/OGG) with HTTP Range support
  app.get('/assets/step:step(\\d+)/audio/:filename', (req, res) => {
    const stepNum = String(req.params.step || '');
    const filename = String(req.params.filename || '');
    if (!/^chokai_\d{2}\.(mp3|wav|m4a|ogg)$/.test(filename)) {
      res.status(400).send('Invalid audio filename');
      return;
    }

    const reqRel = `step${stepNum}/audio/${filename}`;
    const resolvedRel = SHARED_CHOKAI_AUDIO_ALIASES[reqRel] || reqRel;
    const assetsRoot = path.resolve(process.cwd(), 'public', 'assets');
    const distAssetsRoot = path.resolve(process.cwd(), 'dist', 'assets');
    const publicPath = path.resolve(assetsRoot, resolvedRel);
    const distPath = path.resolve(distAssetsRoot, resolvedRel);

    let filePath: string | null = null;
    if (publicPath.startsWith(assetsRoot + path.sep) && fs.existsSync(publicPath)) {
      filePath = publicPath;
    } else if (distPath.startsWith(distAssetsRoot + path.sep) && fs.existsSync(distPath)) {
      filePath = distPath;
    }

    if (!filePath) {
      res.status(404).send('Audio not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = ALLOWED_MEDIA_EXT[ext] || 'audio/mpeg';
    streamMediaWithRange(filePath, contentType, req, res);
  });

  // Serve Uploaded Media with HTTP Range support (critical for iOS Safari audio!)
  app.get('/api/media/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|mp3|wav|m4a|ogg|webm|pdf)$/.test(filename)) {
      res.status(400).send('Invalid media filename');
      return;
    }

    const filePath = path.resolve(UPLOADS_DIR, filename);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).send('Media not found');
      return;
    }

    const ext = path.extname(filename).toLowerCase();
    const contentType = ALLOWED_MEDIA_EXT[ext] || 'application/octet-stream';
    streamMediaWithRange(filePath, contentType, req, res);
  });

  // Expose section metadata if needed
  app.get('/api/meta/sections', (_req, res) => {
    res.json(SECTION_LABELS);
  });

  // Serve favicon directly from public/ (works cleanly with copyPublicDir: false)
  app.get('/favicon.ico', (_req, res) => {
    const pubFavicon = path.resolve(process.cwd(), 'public', 'favicon.ico');
    if (fs.existsSync(pubFavicon)) {
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.sendFile(pubFavicon);
      return;
    }
    res.status(404).end();
  });

  // Prevent unknown /api/* routes from falling through to HTML SPA fallback (avoids {} parse bugs)
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndex = path.resolve(distDir, 'index.html');
  const isProdMode =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && fs.existsSync(distIndex));

  // Mount Vite middleware in development or serve static dist in production
  if (isProdMode) {
    // Serve built JS/CSS bundles from dist/ FIRST
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        etag: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    // Serve static exam media directly from public/assets (no duplicate copies in dist/)
    app.use(
      '/assets',
      express.static(path.resolve(process.cwd(), 'public', 'assets'), {
        maxAge: '7d',
        etag: true,
      }),
    );
    // Missing files under /assets should return 404, not index.html
    app.use('/assets', (_req, res) => {
      res.status(404).send('Asset not found');
    });
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(distIndex);
    });
  } else {
    app.use(
      '/assets',
      express.static(path.resolve(process.cwd(), 'public', 'assets'), {
        maxAge: '7d',
        etag: true,
      }),
    );
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  initRealtimeServer(httpServer, {
    buildSnapshot: () => {
      const db = getDb();
      return {
        students: buildAllStudentSummaries(db),
        activityLog: (db.activityLog || []).slice(0, 40),
      };
    },
    buildStudentSummaryByUsername: (username: string) => {
      const db = getDb();
      const student = db.students[username];
      return student ? buildStudentSummary(db, student) : null;
    },
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TO UCHIHA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
