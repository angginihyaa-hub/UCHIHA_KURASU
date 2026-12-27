import { Hono, type MiddlewareHandler } from 'hono';
import {
  SECTION_LABELS,
  type ActiveExamState,
  type CommunityOverviewResponse,
  type ExamAttempt,
  type JftSection,
  type LearningTrackId,
  type MemberCommunityProfile,
  type Question,
  type StudentPresenceStatus,
  type StudentSummary,
  type TrackAttemptRecord,
  type TrackLeaderboardItem,
  type TrackStatsSummary,
} from '../src/types/jft';
import {
  buildSessionCookieHeader,
  createSessionToken,
  deleteUserSessions,
  extractSessionToken,
  hashPassword,
  kickUserSessions,
  revokeSession,
  safeEqualText,
  verifyPassword,
  verifySessionToken,
  type TokenPayload,
} from './auth';
import { gradeAndFinalizeExam, VALID_SECTIONS } from './exam';
import {
  ATTEMPT_SUMMARY_COLUMNS,
  computeStudentGamification,
  type ClassAttemptSummaryRow,
  type ClassStudentRow,
} from './gamification';
import {
  OPEN_CRUCIAL_STEP_MAX,
  OPEN_CRUCIAL_STEP_MIN,
  IRODORI_APPROVAL_DRAFT_KEY,
  MANUFACTURE_APPROVAL_DRAFT_KEY,
  TO_JUNBI_LOCKED_DRAFT_KEY,
  AVATAR_DRAFT_KEY,
  BIO_DRAFT_KEY,
  TRACK_ATTEMPTS_DRAFT_KEY,
  appendActivityEvent,
  extractAvatarUrl,
  extractIrodoriApproved,
  extractManufactureApproved,
  extractProfileBio,
  extractToJunbiApproved,
  extractTrackAttempts,
  fetchAllRows,
  getSupabase,
  isOpenCrucialStep,
  mapActiveExamRow,
  mapActivityRow,
  mapAttemptRow,
  mapQuestionRow,
  mapStepRow,
  normalizeMemberName,
  toPublicQuestion,
  type DbActiveExamRow,
  type DbActivityRow,
  type DbAdminRow,
  type DbAttemptRow,
  type DbQuestionRow,
  type DbSessionRow,
  type DbStepRow,
  type DbStudentRow,
  type WorkerBindings,
} from './supabase';

type AppEnv = {
  Bindings: WorkerBindings;
  Variables: {
    auth: TokenPayload;
  };
};

const ALLOWED_MEDIA_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
  pdf: 'application/pdf',
};

function sanitizeUsername(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim() : '';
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

function cleanAnswersMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const clean: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 3) {
      clean[k] = v;
    }
  }
  return clean;
}

function cleanHighlightTargets(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items = raw
    .map((x) => (typeof x === 'string' ? x.trim() : ''))
    .filter((x) => x.length > 0);
  return items.length > 0 ? items : undefined;
}

function getEnvAdminCredentials(env: WorkerBindings): { username: string; password: string } | null {
  const envUser = env.ADMIN_USERNAME?.trim();
  const envPass = env.ADMIN_PASSWORD?.trim();
  if (envUser && envPass) {
    return { username: envUser, password: envPass };
  }
  return null;
}

function getStudentStatus(
  student: DbStudentRow,
  activeExam: DbActiveExamRow | undefined,
  online: boolean,
): StudentPresenceStatus {
  if (student.needs_setup) return 'PENDING_SETUP';
  if (student.kicked_flag) return 'KICKED';
  if (activeExam && Date.now() < new Date(activeExam.expires_at).getTime()) {
    return 'IN_EXAM';
  }
  return online ? 'ONLINE' : 'OFFLINE';
}

function questionToDbRow(q: Question, sortOrder: number) {
  return {
    id: q.id,
    step_number: q.stepNumber,
    section: q.section,
    sort_order: sortOrder,
    points: q.points ?? null,
    prompt_jp: q.promptJp,
    prompt_id: q.promptId || '',
    highlight_targets: q.highlightTargets ?? null,
    options: q.options,
    option_images: q.optionImages ?? null,
    correct_index: q.correctIndex,
    explanation: q.explanation,
    option_explanations: q.optionExplanations ?? null,
    wrong_reasons: q.wrongReasons ?? null,
    image_url: q.imageUrl ?? null,
    image_caption: q.imageCaption ?? null,
    image_quality_mode: q.imageQualityMode ?? null,
    audio_url: q.audioUrl ?? null,
    audio_script_jp: q.audioScriptJp ?? null,
    audio_script_id: q.audioScriptId ?? null,
    max_audio_plays: q.maxAudioPlays ?? null,
  };
}

function decodeBase64Bytes(dataBase64: string): Uint8Array {
  const body = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
  const binary = atob(body.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function requireAuth(role?: 'student' | 'admin'): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const { token } = extractSessionToken(c);
    if (!token) {
      return c.json({ error: 'Silakan login terlebih dahulu.' }, 401);
    }

    const supabase = getSupabase(c.env);
    const check = await verifySessionToken(supabase, c.env, token);
    if (!check.valid) {
      if (check.transientError) {
        return c.json({ error: 'Koneksi database sedang sibuk, silakan coba sesaat lagi.' }, 503);
      }
      if (check.kicked) {
        return c.json(
          {
            error: check.reason || 'Sesi Anda telah dihentikan oleh Host.',
            kicked: true,
          },
          401,
        );
      }
      return c.json({ error: 'Sesi login telah berakhir. Silakan login kembali.' }, 401);
    }

    if (role && check.payload.role !== role) {
      return c.json({ error: 'Akses ditolak untuk peran Anda.' }, 403);
    }

    c.executionCtx.waitUntil(
      Promise.resolve(
        supabase
          .from('user_sessions')
          .update({ last_seen_at: new Date().toISOString() })
          .eq('sid', check.payload.sid),
      ),
    );

    c.set('auth', check.payload);
    await next();
  };
}

async function fetchQuestionStepCounts(
  supabase: ReturnType<typeof getSupabase>,
): Promise<Map<number, number>> {
  const rows = await fetchAllRows<{ id: string; step_number: number }>((from, to) =>
    supabase
      .from('questions')
      .select('id, step_number')
      .order('step_number', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to),
  );
  const counts = new Map<number, number>();
  for (const row of rows) {
    counts.set(row.step_number, (counts.get(row.step_number) ?? 0) + 1);
  }
  return counts;
}

async function buildAdminLiveSnapshot(
  supabase: ReturnType<typeof getSupabase>,
  includeAttempts = true,
): Promise<{
  students: StudentSummary[];
  activityLog: ReturnType<typeof mapActivityRow>[];
  attempts: ExamAttempt[];
}> {
  const [
    { data: studentRows },
    questionCountByStep,
    { data: attemptRows },
    { data: activeRows },
    { data: sessionRows },
    { data: activityRows },
  ] = await Promise.all([
    supabase
      .from('students')
      .select('username, full_name, member_id, needs_setup, unlocked_step, kicked_flag, created_at, last_login_at, last_active_at, saved_drafts'),
    fetchQuestionStepCounts(supabase),
    supabase
      .from('exam_attempts')
      .select(ATTEMPT_SUMMARY_COLUMNS)
      .order('submitted_at', { ascending: false })
      .limit(includeAttempts ? 500 : 300),
    supabase.from('active_exams').select('username, step_number, expires_at, answers'),
    supabase
      .from('user_sessions')
      .select('username, role, last_seen_at, kicked, expires_at')
      .eq('role', 'student')
      .eq('kicked', false),
    supabase
      .from('activity_logs')
      .select('*')
      .neq('username', '__menu_locks__')
      .neq('username', '__host_profile__')
      .order('timestamp', { ascending: false })
      .limit(50),
  ]);

  const now = Date.now();
  const onlineUsers = new Set<string>();
  for (const s of (sessionRows || []) as DbSessionRow[]) {
    if (
      now - new Date(s.last_seen_at).getTime() < 1000 * 60 * 5 &&
      now < new Date(s.expires_at).getTime()
    ) {
      onlineUsers.add(s.username);
    }
  }

  const activeByUser = new Map<string, DbActiveExamRow>();
  for (const a of (activeRows || []) as DbActiveExamRow[]) {
    activeByUser.set(a.username, a);
  }

  const attempts = (attemptRows || []).map((r) => mapAttemptRow(r as DbAttemptRow));
  const attemptsByUser = new Map<string, ExamAttempt[]>();
  for (const a of attempts) {
    const list = attemptsByUser.get(a.username) || [];
    list.push(a);
    attemptsByUser.set(a.username, list);
  }

  const students: StudentSummary[] = ((studentRows || []) as DbStudentRow[])
    .map((s) => {
      const studentAttempts = attemptsByUser.get(s.username) || [];
      const latest = studentAttempts[0] || null;
      const active = activeByUser.get(s.username);
      const activeStep = active && now < new Date(active.expires_at).getTime() ? active.step_number : null;
      const activeTotal = activeStep ? questionCountByStep.get(activeStep) ?? 0 : 0;
      const activeAnswered =
        active && activeStep !== null && active.answers ? Object.keys(active.answers).length : 0;

      return {
        username: s.username,
        fullName: s.full_name,
        memberId: s.member_id ?? undefined,
        needsSetup: s.needs_setup,
        unlockedStep: s.unlocked_step,
        irodoriApproved: extractIrodoriApproved(s.saved_drafts),
        manufactureApproved: extractManufactureApproved(s.saved_drafts),
        toJunbiApproved: extractToJunbiApproved(s.saved_drafts),
        avatarUrl: extractAvatarUrl(s.saved_drafts),
        bio: extractProfileBio(s.saved_drafts),
        status: getStudentStatus(s, active, onlineUsers.has(s.username)),
        activeStep,
        activeAnsweredCount: activeAnswered,
        activeTotalQuestions: activeTotal,
        lastScore: latest ? latest.score : null,
        lastPassed: latest ? latest.passed : null,
        lastAttemptAt: latest ? latest.submittedAt : null,
        totalAttempts: studentAttempts.length,
        createdAt: s.created_at,
        lastLoginAt: s.last_login_at,
        lastActiveAt: s.last_active_at,
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));

  return {
    students,
    activityLog: (activityRows || []).map((r) => mapActivityRow(r as DbActivityRow)),
    attempts,
  };
}

const app = new Hono<AppEnv>();

app.onError((err, c) => {
  console.error(
    JSON.stringify({
      message: 'unhandled worker error',
      path: new URL(c.req.url).pathname,
      error: err instanceof Error ? err.message : String(err),
    }),
  );
  return c.json({ error: 'Terjadi kesalahan pada server.' }, 500);
});

// ==================== AUTH ROUTES ====================
function formatSupabaseErrorMessage(err: { message?: string } | null | undefined): string {
  const msg = String(err?.message || '').toLowerCase();
  if (msg.includes('exceed_egress_quota') || msg.includes('restricted')) {
    return 'Layanan database Supabase sedang dibatasi karena kuota egress habis. Admin perlu membuka limit/upgrade di dashboard Supabase.';
  }
  return 'Koneksi ke database sedang bermasalah. Silakan coba sesaat lagi.';
}

app.get('/api/auth/status', async (c) => {
  const envAdmin = getEnvAdminCredentials(c.env);
  const supabase = getSupabase(c.env);
  const { data: adminRow, error: adminErr } = await supabase
    .from('admins')
    .select('username')
    .limit(1)
    .maybeSingle<{ username: string }>();

  if (adminErr && !envAdmin) {
    return c.json({ error: formatSupabaseErrorMessage(adminErr) }, 503);
  }

  return c.json({
    adminConfiguredViaEnv: Boolean(envAdmin),
    adminClaimed: Boolean(envAdmin || adminRow),
  });
});

app.get('/api/auth/me', async (c) => {
  const { token } = extractSessionToken(c);
  if (!token) {
    return c.json({ error: 'Belum ada sesi aktif.' }, 401);
  }

  const supabase = getSupabase(c.env);
  const check = await verifySessionToken(supabase, c.env, token);
  if (!check.valid) {
    c.header('Set-Cookie', buildSessionCookieHeader(c.req.url, '', true));
    if (check.kicked) {
      return c.json(
        {
          error: check.reason || 'Sesi Anda telah dihentikan oleh Host.',
          kicked: true,
        },
        401,
      );
    }
    return c.json({ error: 'Sesi tidak ditemukan.' }, 401);
  }

  const nowIso = new Date().toISOString();
  c.executionCtx.waitUntil(
    Promise.resolve(
      supabase.from('user_sessions').update({ last_seen_at: nowIso }).eq('sid', check.payload.sid),
    ),
  );

  if (check.payload.role === 'admin') {
    return c.json({
      token,
      user: {
        username: check.payload.username,
        fullName: 'Anggi Sensei (Host)',
        role: 'admin',
        unlockedStep: 99,
        irodoriApproved: true,
        manufactureApproved: true,
        toJunbiApproved: true,
      },
    });
  }

  const { data: student } = await supabase
    .from('students')
    .select('*')
    .eq('username', check.payload.username)
    .maybeSingle<DbStudentRow>();

  if (!student) {
    c.header('Set-Cookie', buildSessionCookieHeader(c.req.url, '', true));
    return c.json({ error: 'Akun tidak ditemukan.' }, 401);
  }

  c.executionCtx.waitUntil(
    Promise.resolve(
      supabase.from('students').update({ last_active_at: nowIso }).eq('username', student.username),
    ),
  );

  return c.json({
    token,
    user: {
      username: student.username,
      fullName: student.full_name,
      role: 'student',
      unlockedStep: student.unlocked_step,
      irodoriApproved: extractIrodoriApproved(student.saved_drafts),
      manufactureApproved: extractManufactureApproved(student.saved_drafts),
      toJunbiApproved: extractToJunbiApproved(student.saved_drafts),
      avatarUrl: extractAvatarUrl(student.saved_drafts),
      bio: extractProfileBio(student.saved_drafts),
    },
  });
});

app.get('/api/auth/pending-members', async (c) => {
  const supabase = getSupabase(c.env);
  const { data: rows } = await supabase
    .from('students')
    .select('member_id, full_name')
    .eq('needs_setup', true)
    .not('member_id', 'is', null);

  const members = (rows || [])
    .map((r) => ({
      memberId: String((r as { member_id: string }).member_id),
      fullName: String((r as { full_name: string }).full_name),
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));

  return c.json({ members });
});

app.post('/api/auth/register', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const username = sanitizeUsername(body.username);
  const rawFullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const memberId = typeof body.memberId === 'string' ? body.memberId.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (username.length < 3 || username.length > 32 || !/^[a-zA-Z0-9_.-]+$/.test(username)) {
    return c.json(
      { error: 'Username harus 3–32 karakter (huruf, angka, titik, atau garis bawah).' },
      400,
    );
  }
  if (password.length < 4 || password.length > 64) {
    return c.json({ error: 'Password minimal 4 karakter.' }, 400);
  }

  const key = username.toLowerCase();
  const supabase = getSupabase(c.env);

  let targetPending: DbStudentRow | null = null;
  if (memberId) {
    const { data: matched } = await supabase
      .from('students')
      .select('*')
      .eq('member_id', memberId)
      .maybeSingle<DbStudentRow>();
    if (!matched) {
      return c.json({ error: 'Data member tidak ditemukan.' }, 404);
    }
    if (!matched.needs_setup) {
      return c.json(
        {
          error:
            'Akun member ini sudah aktif. Silakan masuk melalui tab Masuk Siswa menggunakan username dan password Anda.',
        },
        409,
      );
    }
    targetPending = matched;
  } else if (rawFullName) {
    const normalized = normalizeMemberName(rawFullName);
    const { data: pendingRows } = await supabase
      .from('students')
      .select('*')
      .eq('needs_setup', true);
    const matched = ((pendingRows || []) as DbStudentRow[]).find(
      (s) => normalizeMemberName(s.full_name) === normalized,
    );
    if (matched) targetPending = matched;
  }

  const finalFullName = targetPending ? targetPending.full_name : rawFullName;
  if (finalFullName.length < 2 || finalFullName.length > 60) {
    return c.json({ error: 'Pilih nama member atau isi nama lengkap (2–60 karakter).' }, 400);
  }

  const { data: existingByKey } = await supabase
    .from('students')
    .select('username')
    .eq('username', key)
    .maybeSingle();

  if (existingByKey && (!targetPending || key !== targetPending.username)) {
    return c.json({ error: 'Username sudah digunakan. Silakan pilih username lain.' }, 409);
  }

  const nowIso = new Date().toISOString();
  const unlockedStep = targetPending ? Math.max(1, targetPending.unlocked_step || 1) : 1;
  const passwordHash = await hashPassword(password);

  if (targetPending && targetPending.username !== key) {
    await supabase.from('students').delete().eq('username', targetPending.username);
  }

  const { error: upsertErr } = await supabase.from('students').upsert(
    {
      username: key,
      full_name: finalFullName,
      password_hash: passwordHash,
      member_id: targetPending?.member_id ?? null,
      needs_setup: false,
      unlocked_step: unlockedStep,
      kicked_flag: false,
      created_at: targetPending?.created_at || nowIso,
      last_login_at: nowIso,
      last_active_at: nowIso,
      saved_drafts: targetPending?.saved_drafts || {},
    },
    { onConflict: 'username' },
  );

  if (upsertErr) {
    throw new Error(upsertErr.message);
  }

  const { token } = await createSessionToken(supabase, c.env, key, 'student');
  c.header('Set-Cookie', buildSessionCookieHeader(c.req.url, token));

  await appendActivityEvent(supabase, {
    type: 'REGISTERED',
    username: key,
    fullName: finalFullName,
    detail: targetPending
      ? 'Member mengaktivasi username & password permanen lalu masuk ke portal'
      : 'Peserta baru mendaftar akun permanen dan masuk ke portal',
  });

  return c.json(
    {
      token,
      user: {
        username: key,
        fullName: finalFullName,
        role: 'student',
        unlockedStep,
        irodoriApproved: extractIrodoriApproved(targetPending?.saved_drafts),
        manufactureApproved: extractManufactureApproved(targetPending?.saved_drafts),
        toJunbiApproved: extractToJunbiApproved(targetPending?.saved_drafts),
      },
    },
    201,
  );
});

app.post('/api/auth/login', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const rawIdentifier = sanitizeUsername(body.username);
  const username = rawIdentifier.toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username || !password) {
    return c.json({ error: 'Masukkan username dan password.' }, 400);
  }

  const supabase = getSupabase(c.env);
  const { data: student, error: studentErr } = await supabase
    .from('students')
    .select('*')
    .eq('username', username)
    .maybeSingle<DbStudentRow>();

  if (studentErr) {
    return c.json({ error: formatSupabaseErrorMessage(studentErr) }, 503);
  }

  if (student?.needs_setup) {
    return c.json(
      {
        error:
          'Akun member belum diaktivasi. Silakan buat Username dan Password terlebih dahulu di tab Aktivasi Member.',
      },
      403,
    );
  }

  if (!student) {
    const normalized = normalizeMemberName(rawIdentifier);
    const { data: pendingRows } = await supabase
      .from('students')
      .select('full_name')
      .eq('needs_setup', true);
    const pendingByName = (pendingRows || []).find(
      (s) => normalizeMemberName(String((s as { full_name: string }).full_name)) === normalized,
    );
    if (pendingByName) {
      return c.json(
        {
          error:
            'Nama Anda terdaftar sebagai member, namun belum memiliki username & password. Silakan aktivasi terlebih dahulu di tab Aktivasi Member.',
        },
        403,
      );
    }
    return c.json({ error: 'Username atau password salah.' }, 401);
  }

  if (!(await verifyPassword(password, student.password_hash))) {
    return c.json({ error: 'Username atau password salah.' }, 401);
  }

  const nowIso = new Date().toISOString();
  await supabase
    .from('students')
    .update({ kicked_flag: false, last_login_at: nowIso, last_active_at: nowIso })
    .eq('username', student.username);

  const { token } = await createSessionToken(supabase, c.env, student.username, 'student');
  c.header('Set-Cookie', buildSessionCookieHeader(c.req.url, token));

  await appendActivityEvent(supabase, {
    type: 'LOGGED_IN',
    username: student.username,
    fullName: student.full_name,
    detail: 'Masuk ke portal simulasi',
  });

  return c.json({
    token,
    user: {
      username: student.username,
      fullName: student.full_name,
      role: 'student',
      unlockedStep: student.unlocked_step,
      irodoriApproved: extractIrodoriApproved(student.saved_drafts),
      manufactureApproved: extractManufactureApproved(student.saved_drafts),
      toJunbiApproved: extractToJunbiApproved(student.saved_drafts),
      avatarUrl: extractAvatarUrl(student.saved_drafts),
      bio: extractProfileBio(student.saved_drafts),
    },
  });
});

app.post('/api/auth/admin/claim', async (c) => {
  const envAdmin = getEnvAdminCredentials(c.env);
  const supabase = getSupabase(c.env);
  const { data: existingAdmin, error: adminCheckErr } = await supabase
    .from('admins')
    .select('username')
    .limit(1)
    .maybeSingle<{ username: string }>();

  if (adminCheckErr && !envAdmin) {
    return c.json({ error: formatSupabaseErrorMessage(adminCheckErr) }, 503);
  }

  if (envAdmin || existingAdmin) {
    return c.json({ error: 'Akun Host Admin sudah aktif. Silakan gunakan Login Admin.' }, 403);
  }

  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const username = sanitizeUsername(body.username);
  const password = typeof body.password === 'string' ? body.password : '';
  if (username.length < 3 || password.length < 6) {
    return c.json({ error: 'Username minimal 3 karakter dan Password minimal 6 karakter.' }, 400);
  }

  const passwordHash = await hashPassword(password);
  const { error: insertErr } = await supabase.from('admins').insert({
    username,
    password_hash: passwordHash,
  });
  if (insertErr) {
    throw new Error(insertErr.message);
  }

  const { token } = await createSessionToken(supabase, c.env, username, 'admin');
  c.header('Set-Cookie', buildSessionCookieHeader(c.req.url, token));
  return c.json(
    {
      token,
      user: {
        username,
        fullName: 'Anggi Sensei (Host)',
        role: 'admin',
        unlockedStep: 99,
      },
    },
    201,
  );
});

app.post('/api/auth/admin/login', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const username = sanitizeUsername(body.username);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username || !password) {
    return c.json({ error: 'Masukkan username dan password Admin.' }, 400);
  }

  const supabase = getSupabase(c.env);
  const envAdmin = getEnvAdminCredentials(c.env);

  if (envAdmin) {
    const [okUser, okPass] = await Promise.all([
      safeEqualText(username.toLowerCase(), envAdmin.username.toLowerCase()),
      safeEqualText(password, envAdmin.password),
    ]);
    if (!okUser || !okPass) {
      return c.json({ error: 'Kredensial Admin tidak valid.' }, 401);
    }
    const { token } = await createSessionToken(supabase, c.env, envAdmin.username, 'admin');
    c.header('Set-Cookie', buildSessionCookieHeader(c.req.url, token));
    return c.json({
      token,
      user: {
        username: envAdmin.username,
        fullName: 'Anggi Sensei (Host)',
        role: 'admin',
        unlockedStep: 99,
      },
    });
  }

  const { data: adminRows, error: adminErr } = await supabase.from('admins').select('*').limit(1);
  if (adminErr) {
    return c.json({ error: formatSupabaseErrorMessage(adminErr) }, 503);
  }
  const admin = (adminRows?.[0] as DbAdminRow | undefined) ?? null;
  if (!admin) {
    return c.json(
      { error: 'Akun Admin belum diaktivasi. Silakan aktivasi perdana terlebih dahulu.' },
      400,
    );
  }

  const [userMatch, passMatch] = await Promise.all([
    safeEqualText(username.toLowerCase(), admin.username.toLowerCase()),
    verifyPassword(password, admin.password_hash),
  ]);
  if (!userMatch || !passMatch) {
    return c.json({ error: 'Username atau password Admin salah.' }, 401);
  }

  const { token } = await createSessionToken(supabase, c.env, admin.username, 'admin');
  c.header('Set-Cookie', buildSessionCookieHeader(c.req.url, token));
  return c.json({
    token,
    user: {
      username: admin.username,
      fullName: 'Anggi Sensei (Host)',
      role: 'admin',
      unlockedStep: 99,
    },
  });
});

app.post('/api/auth/logout', async (c) => {
  const { token } = extractSessionToken(c);
  if (token) {
    const supabase = getSupabase(c.env);
    const check = await verifySessionToken(supabase, c.env, token);
    if (check.valid) {
      await revokeSession(supabase, check.payload.sid);
      if (check.payload.role === 'student') {
        const { data: st } = await supabase
          .from('students')
          .select('username, full_name')
          .eq('username', check.payload.username)
          .maybeSingle<{ username: string; full_name: string }>();
        if (st) {
          await appendActivityEvent(supabase, {
            type: 'LOGGED_OUT',
            username: st.username,
            fullName: st.full_name,
            detail: 'Keluar dari sesi',
          });
        }
      }
    }
  }
  c.header('Set-Cookie', buildSessionCookieHeader(c.req.url, '', true));
  return c.json({ ok: true });
});

// ==================== STUDENT ROUTES ====================
app.get('/api/student/dashboard', requireAuth('student'), async (c) => {
  const auth = c.get('auth');
  const supabase = getSupabase(c.env);

  const [{ data: student }, { data: activeRow }] = await Promise.all([
    supabase
      .from('students')
      .select('username, full_name, unlocked_step, saved_drafts')
      .eq('username', auth.username)
      .maybeSingle<DbStudentRow>(),
    supabase
      .from('active_exams')
      .select('*')
      .eq('username', auth.username)
      .maybeSingle<DbActiveExamRow>(),
  ]);

  if (!student) {
    return c.json({ error: 'Akun siswa tidak ditemukan.' }, 404);
  }

  const nowMs = Date.now();
  await supabase
    .from('students')
    .update({ last_active_at: new Date(nowMs).toISOString() })
    .eq('username', student.username);

  let autoSubmittedAttempt: ExamAttempt | null = null;
  let currentActive = activeRow;
  let unlockedStep = student.unlocked_step;

  if (currentActive && nowMs >= new Date(currentActive.expires_at).getTime()) {
    const finalized = await gradeAndFinalizeExam(supabase, student, currentActive, true);
    autoSubmittedAttempt = finalized.attempt;
    unlockedStep = finalized.unlockedStep;
    currentActive = null;
  }

  // Handle any expired background step drafts (preserve internal '__' metadata keys)
  const savedDrafts: Record<string, unknown> = { ...(student.saved_drafts || {}) };
  let draftsChanged = false;
  for (const [stepKey, rawDraft] of Object.entries(savedDrafts)) {
    if (stepKey.startsWith('__')) continue;
    const draft = rawDraft as ActiveExamState | undefined;
    if (!draft || typeof draft !== 'object' || nowMs >= draft.expiresAtMs) {
      if (
        draft &&
        typeof draft === 'object' &&
        Object.keys(draft.answers || {}).length > 0 &&
        !currentActive
      ) {
        const fakeRow: DbActiveExamRow = {
          username: student.username,
          attempt_id: draft.attemptId,
          step_number: draft.stepNumber,
          started_at: new Date(draft.startedAtMs).toISOString(),
          expires_at: new Date(draft.expiresAtMs).toISOString(),
          answers: draft.answers || {},
          flagged: draft.flagged || [],
          audio_play_counts: draft.audioPlayCounts || {},
          current_index: draft.currentIndex ?? 0,
          updated_at: new Date(draft.updatedAtMs || draft.startedAtMs).toISOString(),
        };
        const finalized = await gradeAndFinalizeExam(supabase, student, fakeRow, true);
        if (!autoSubmittedAttempt) {
          autoSubmittedAttempt = finalized.attempt;
        }
        unlockedStep = finalized.unlockedStep;
      }
      delete savedDrafts[stepKey];
      draftsChanged = true;
    }
  }
  if (draftsChanged) {
    await supabase
      .from('students')
      .update({ saved_drafts: savedDrafts })
      .eq('username', student.username);
  }

  const draftByStep = new Map<number, ActiveExamState>();
  for (const [stepKey, rawDraft] of Object.entries(savedDrafts)) {
    if (stepKey.startsWith('__')) continue;
    const draft = rawDraft as ActiveExamState | undefined;
    if (draft && typeof draft === 'object' && nowMs < draft.expiresAtMs) {
      draftByStep.set(draft.stepNumber, draft);
    }
  }
  if (currentActive && nowMs < new Date(currentActive.expires_at).getTime()) {
    const mapped = mapActiveExamRow(currentActive);
    draftByStep.set(mapped.stepNumber, mapped);
  }

  const [
    { data: stepRows },
    countsByStep,
    { data: attemptRows },
    { data: classStudentRows },
    classAttemptRows,
  ] = await Promise.all([
    supabase.from('steps').select('*').order('step_number', { ascending: true }),
    fetchQuestionStepCounts(supabase),
    supabase
      .from('exam_attempts')
      .select(ATTEMPT_SUMMARY_COLUMNS)
      .eq('username', student.username)
      .order('submitted_at', { ascending: false }),
    supabase
      .from('students')
      .select('username, full_name, needs_setup, unlocked_step'),
    fetchAllRows<ClassAttemptSummaryRow>(
      (from, to) =>
        supabase
          .from('exam_attempts')
          .select('id, username, full_name, step_number, score, max_score, passed, duration_seconds_used, submitted_at')
          .order('submitted_at', { ascending: false })
          .order('id', { ascending: true })
          .range(from, to),
      2,
    ),
  ]);

  const attempts = (attemptRows || []).map((r) => mapAttemptRow(r as DbAttemptRow));

  const steps = (stepRows || []).map((row) => {
    const step = mapStepRow(row as DbStepRow);
    const qCount = countsByStep.get(step.stepNumber) ?? 0;
    const stepAttempts = attempts.filter((a) => a.stepNumber === step.stepNumber);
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
      unlocked: step.stepNumber <= unlockedStep || isOpenCrucialStep(step.stepNumber),
      bestScore,
      latestScore: latestAttempt ? latestAttempt.score : null,
      latestPassed: latestAttempt ? latestAttempt.passed : null,
      latestAttemptAt: latestAttempt ? latestAttempt.submittedAt : null,
      attemptCount: stepAttempts.length,
      passed,
      inProgress,
    };
  });

  const activeDraft =
    currentActive && nowMs < new Date(currentActive.expires_at).getTime()
      ? mapActiveExamRow(currentActive)
      : Array.from(draftByStep.values()).sort(
          (a, b) => (b.updatedAtMs || b.startedAtMs) - (a.updatedAtMs || a.startedAtMs),
        )[0] || null;

  const activeQCount = activeDraft ? countsByStep.get(activeDraft.stepNumber) ?? 0 : 0;

  const gamification = computeStudentGamification(
    student.username,
    unlockedStep,
    attempts,
    (classStudentRows || []) as ClassStudentRow[],
    (classAttemptRows || []) as ClassAttemptSummaryRow[],
  );

  return c.json({
    user: {
      username: student.username,
      fullName: student.full_name,
      role: 'student',
      unlockedStep,
      irodoriApproved: extractIrodoriApproved(savedDrafts),
      manufactureApproved: extractManufactureApproved(savedDrafts),
      toJunbiApproved: extractToJunbiApproved(savedDrafts),
      avatarUrl: extractAvatarUrl(savedDrafts),
      bio: extractProfileBio(savedDrafts),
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
    gamification,
  });
});

app.get('/api/student/attempts/:id', requireAuth(), async (c) => {
  const auth = c.get('auth');
  const attemptId = String(c.req.param('id') || '').trim();
  if (!attemptId) {
    return c.json({ error: 'ID riwayat ujian tidak valid.' }, 400);
  }

  const supabase = getSupabase(c.env);
  let query = supabase.from('exam_attempts').select('*').eq('id', attemptId);
  if (auth.role !== 'admin') {
    query = query.eq('username', auth.username);
  }
  const { data: row, error } = await query.maybeSingle<DbAttemptRow>();

  if (error || !row) {
    return c.json({ error: 'Riwayat evaluasi ujian tidak ditemukan.' }, 404);
  }

  return c.json({ attempt: mapAttemptRow(row) });
});

app.get('/api/student/practice/wrong', requireAuth('student'), async (c) => {
  const auth = c.get('auth');
  const stepParam = c.req.query('stepNumber');
  const filterStep = stepParam ? Number(stepParam) : null;
  const supabase = getSupabase(c.env);

  let attemptsQuery = supabase
    .from('exam_attempts')
    .select('id, step_number, submitted_at, evaluations')
    .eq('username', auth.username)
    .order('submitted_at', { ascending: false })
    .limit(20);

  if (filterStep && Number.isInteger(filterStep) && filterStep >= 1) {
    attemptsQuery = attemptsQuery.eq('step_number', filterStep);
  }

  const { data: attemptRows } = await attemptsQuery;
  const seenIds = new Set<string>();
  const wrongById = new Map<string, number | null>();

  for (const row of attemptRows || []) {
    const evals = (row as { evaluations?: ExamAttempt['evaluations'] }).evaluations || [];
    for (const ev of evals) {
      if (!ev || !ev.questionId || seenIds.has(ev.questionId)) continue;
      seenIds.add(ev.questionId);
      if (!ev.isCorrect) {
        wrongById.set(ev.questionId, ev.selectedIndex ?? null);
      }
    }
  }

  const wrongIds = Array.from(wrongById.keys()).slice(0, 40);
  if (wrongIds.length === 0) {
    return c.json({ items: [], totalWrongAvailable: 0 });
  }

  const { data: qRows } = await supabase
    .from('questions')
    .select('*')
    .in('id', wrongIds)
    .order('step_number', { ascending: true })
    .order('sort_order', { ascending: true });

  const items = (qRows || []).map((r) => {
    const q = mapQuestionRow(r as DbQuestionRow);
    return {
      id: q.id,
      stepNumber: q.stepNumber,
      section: q.section,
      promptJp: q.promptJp,
      promptId: q.promptId,
      highlightTargets: q.highlightTargets,
      options: q.options,
      optionImages: q.optionImages,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      wrongReasons: q.wrongReasons,
      imageUrl: q.imageUrl,
      audioUrl: q.audioUrl,
      audioScriptJp: q.audioScriptJp,
      lastSelectedIndex: wrongById.get(q.id) ?? null,
    };
  });

  return c.json({
    items,
    totalWrongAvailable: wrongById.size,
  });
});

app.get('/api/student/practice/flashcards', requireAuth('student'), async (c) => {
  const auth = c.get('auth');
  const stepParam = c.req.query('stepNumber');
  const requestedStep = stepParam ? Number(stepParam) : null;
  const supabase = getSupabase(c.env);

  const { data: student } = await supabase
    .from('students')
    .select('unlocked_step')
    .eq('username', auth.username)
    .maybeSingle<{ unlocked_step: number }>();

  const maxStep = Math.max(1, student?.unlocked_step || 1);

  const qRows = await fetchAllRows<DbQuestionRow>((from, to) => {
    let qQuery = supabase
      .from('questions')
      .select('*')
      .in('section', ['MOJI_GOI', 'KAIWA_HYOGEN']);

    if (
      requestedStep &&
      Number.isInteger(requestedStep) &&
      requestedStep >= 1 &&
      (requestedStep <= maxStep || isOpenCrucialStep(requestedStep))
    ) {
      qQuery = qQuery.eq('step_number', requestedStep);
    } else {
      qQuery = qQuery.or(
        `step_number.lte.${maxStep},and(step_number.gte.${OPEN_CRUCIAL_STEP_MIN},step_number.lte.${OPEN_CRUCIAL_STEP_MAX})`,
      );
    }

    return qQuery
      .order('step_number', { ascending: true })
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to);
  });

  const pool = qRows
    .map((r) => mapQuestionRow(r))
    .filter((q) => q.options.length >= 2);

  // Fisher-Yates shuffle for fresh random 12-card 5-minute sprint
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const items = pool.slice(0, 12).map((q) => ({
    id: q.id,
    stepNumber: q.stepNumber,
    section: q.section,
    promptJp: q.promptJp,
    promptId: q.promptId,
    highlightTargets: q.highlightTargets,
    options: q.options,
    optionImages: q.optionImages,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    wrongReasons: q.wrongReasons,
    imageUrl: q.imageUrl,
  }));

  return c.json({
    items,
    maxUnlockedStep: maxStep,
  });
});

app.post('/api/exam/start', requireAuth('student'), async (c) => {
  const auth = c.get('auth');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const stepNumber = Number(body.stepNumber);
  const forceRestart = Boolean(body.restart);

  if (!Number.isInteger(stepNumber) || stepNumber < 1) {
    return c.json({ error: 'Nomor Step tidak valid.' }, 400);
  }

  const supabase = getSupabase(c.env);
  const [
    { data: student },
    { data: stepRow },
    { data: questionRows },
    { data: existingActive },
    { count: previousStepAttempts },
  ] = await Promise.all([
    supabase.from('students').select('*').eq('username', auth.username).maybeSingle<DbStudentRow>(),
    supabase.from('steps').select('*').eq('step_number', stepNumber).maybeSingle<DbStepRow>(),
    supabase
      .from('questions')
      .select('*')
      .eq('step_number', stepNumber)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('active_exams')
      .select('*')
      .eq('username', auth.username)
      .maybeSingle<DbActiveExamRow>(),
    supabase
      .from('exam_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('username', auth.username)
      .eq('step_number', stepNumber),
  ]);

  if (!student) {
    return c.json({ error: 'Akun siswa tidak ditemukan.' }, 404);
  }
  if (!stepRow) {
    return c.json({ error: 'Paket simulasi tidak ditemukan.' }, 404);
  }
  if (stepNumber > student.unlocked_step && !isOpenCrucialStep(stepNumber)) {
    return c.json(
      {
        error: `Step ${stepNumber} masih terkunci. Anda wajib mencapai nilai minimal 220/250 di Step ${stepNumber - 1} terlebih dahulu.`,
      },
      403,
    );
  }

  const stepQuestions = (questionRows || []).map((r) => mapQuestionRow(r as DbQuestionRow));
  if (stepQuestions.length === 0) {
    return c.json(
      { error: 'Belum ada soal pada paket ini. Hubungi Anggi Sensei untuk mengunggah soal.' },
      400,
    );
  }

  const step = mapStepRow(stepRow);
  const nowMs = Date.now();
  const savedDrafts: Record<string, unknown> = { ...(student.saved_drafts || {}) };
  let activeRow = existingActive;

  if (activeRow && nowMs >= new Date(activeRow.expires_at).getTime()) {
    await gradeAndFinalizeExam(supabase, student, activeRow, true);
    activeRow = null;
  }

  if (activeRow && activeRow.step_number !== stepNumber && nowMs < new Date(activeRow.expires_at).getTime()) {
    savedDrafts[String(activeRow.step_number)] = mapActiveExamRow(activeRow);
  }

  let existingForStep: ActiveExamState | null = null;
  if (!forceRestart) {
    if (activeRow && activeRow.step_number === stepNumber && nowMs < new Date(activeRow.expires_at).getTime()) {
      existingForStep = mapActiveExamRow(activeRow);
    } else {
      const candidateDraft = savedDrafts[String(stepNumber)] as ActiveExamState | undefined;
      if (candidateDraft && typeof candidateDraft === 'object' && nowMs < candidateDraft.expiresAtMs) {
        existingForStep = candidateDraft;
      }
    }
  }

  let startedFresh = false;
  let activeState: ActiveExamState;
  if (existingForStep) {
    activeState = existingForStep;
  } else {
    const durationMs = (step.durationMinutes || 60) * 60 * 1000;
    activeState = {
      attemptId: crypto.randomUUID(),
      stepNumber,
      startedAtMs: nowMs,
      expiresAtMs: nowMs + durationMs,
      answers: {},
      flagged: [],
      audioPlayCounts: {},
      currentIndex: 0,
      updatedAtMs: nowMs,
    };
    startedFresh = true;
  }

  savedDrafts[String(stepNumber)] = activeState;
  const newActiveDbRow: DbActiveExamRow = {
    username: student.username,
    attempt_id: activeState.attemptId,
    step_number: activeState.stepNumber,
    started_at: new Date(activeState.startedAtMs).toISOString(),
    expires_at: new Date(activeState.expiresAtMs).toISOString(),
    answers: activeState.answers,
    flagged: activeState.flagged,
    audio_play_counts: activeState.audioPlayCounts,
    current_index: activeState.currentIndex ?? 0,
    updated_at: new Date(nowMs).toISOString(),
  };

  await Promise.all([
    supabase.from('active_exams').upsert(newActiveDbRow, { onConflict: 'username' }),
    supabase
      .from('students')
      .update({
        saved_drafts: savedDrafts,
        last_active_at: new Date(nowMs).toISOString(),
      })
      .eq('username', student.username),
  ]);

  if (startedFresh) {
    await appendActivityEvent(supabase, {
      type: 'EXAM_STARTED',
      username: student.username,
      fullName: student.full_name,
      stepNumber,
      detail: forceRestart
        ? `Mengulang Step ${stepNumber} dari awal`
        : `Mulai mengerjakan Step ${stepNumber}`,
    });
  }

  const remainingSeconds = Math.max(0, Math.floor((activeState.expiresAtMs - Date.now()) / 1000));

  return c.json({
    step,
    attemptId: activeState.attemptId,
    attemptNumber: (previousStepAttempts ?? 0) + 1,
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

app.post('/api/exam/sync', requireAuth('student'), async (c) => {
  const auth = c.get('auth');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const supabase = getSupabase(c.env);

  const [{ data: student }, { data: activeRow }] = await Promise.all([
    supabase
      .from('students')
      .select('username, full_name, unlocked_step, saved_drafts')
      .eq('username', auth.username)
      .maybeSingle<DbStudentRow>(),
    supabase
      .from('active_exams')
      .select('*')
      .eq('username', auth.username)
      .maybeSingle<DbActiveExamRow>(),
  ]);

  if (!student || !activeRow) {
    return c.json({ error: 'Sesi ujian tidak aktif.' }, 404);
  }

  const nowMs = Date.now();
  const expiresAtMs = new Date(activeRow.expires_at).getTime();
  if (nowMs >= expiresAtMs) {
    const { attempt } = await gradeAndFinalizeExam(supabase, student, activeRow, true);
    return c.json({ expired: true, attempt });
  }

  const nextAnswers =
    body.answers && typeof body.answers === 'object'
      ? cleanAnswersMap(body.answers)
      : activeRow.answers;
  const nextFlagged = Array.isArray(body.flagged)
    ? body.flagged.filter((item): item is string => typeof item === 'string')
    : activeRow.flagged;

  let nextAudioCounts = activeRow.audio_play_counts;
  if (body.audioPlayCounts && typeof body.audioPlayCounts === 'object') {
    const cleanCounts: Record<string, number> = {};
    for (const [k, v] of Object.entries(body.audioPlayCounts as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        cleanCounts[k] = v;
      }
    }
    nextAudioCounts = cleanCounts;
  }

  const nextCurrentIndex =
    typeof body.currentIndex === 'number' && Number.isFinite(body.currentIndex)
      ? Math.max(0, Math.floor(body.currentIndex))
      : activeRow.current_index ?? 0;

  const nowIso = new Date(nowMs).toISOString();
  const savedDrafts: Record<string, unknown> = { ...(student.saved_drafts || {}) };
  savedDrafts[String(activeRow.step_number)] = {
    attemptId: activeRow.attempt_id,
    stepNumber: activeRow.step_number,
    startedAtMs: new Date(activeRow.started_at).getTime(),
    expiresAtMs,
    answers: nextAnswers,
    flagged: nextFlagged,
    audioPlayCounts: nextAudioCounts,
    currentIndex: nextCurrentIndex,
    updatedAtMs: nowMs,
  };

  await Promise.all([
    supabase
      .from('active_exams')
      .update({
        answers: nextAnswers,
        flagged: nextFlagged,
        audio_play_counts: nextAudioCounts,
        current_index: nextCurrentIndex,
        updated_at: nowIso,
      })
      .eq('username', student.username),
    supabase
      .from('students')
      .update({
        saved_drafts: savedDrafts,
        last_active_at: nowIso,
      })
      .eq('username', student.username),
  ]);

  return c.json({
    expired: false,
    savedAt: nowIso,
    remainingSeconds: Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000)),
  });
});

app.get('/api/exam/heartbeat', requireAuth('student'), async (c) => {
  const auth = c.get('auth');
  const supabase = getSupabase(c.env);

  const [{ data: student }, { data: activeRow }] = await Promise.all([
    supabase
      .from('students')
      .select('username, full_name, unlocked_step, saved_drafts')
      .eq('username', auth.username)
      .maybeSingle<DbStudentRow>(),
    supabase
      .from('active_exams')
      .select('*')
      .eq('username', auth.username)
      .maybeSingle<DbActiveExamRow>(),
  ]);

  if (!student || !activeRow) {
    return c.json({ active: false, remainingSeconds: 0 });
  }

  const expiresAtMs = new Date(activeRow.expires_at).getTime();
  if (Date.now() >= expiresAtMs) {
    const { attempt } = await gradeAndFinalizeExam(supabase, student, activeRow, true);
    return c.json({ active: false, expired: true, attempt });
  }

  return c.json({
    active: true,
    expired: false,
    remainingSeconds: Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000)),
  });
});

app.post('/api/exam/submit', requireAuth('student'), async (c) => {
  const auth = c.get('auth');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const supabase = getSupabase(c.env);

  const [{ data: student }, { data: activeRow }] = await Promise.all([
    supabase
      .from('students')
      .select('username, full_name, unlocked_step, saved_drafts')
      .eq('username', auth.username)
      .maybeSingle<DbStudentRow>(),
    supabase
      .from('active_exams')
      .select('*')
      .eq('username', auth.username)
      .maybeSingle<DbActiveExamRow>(),
  ]);

  if (!student || !activeRow) {
    return c.json({ error: 'Tidak ada sesi ujian aktif untuk disubmit.' }, 404);
  }

  if (body.answers && typeof body.answers === 'object') {
    activeRow.answers = cleanAnswersMap(body.answers);
  }

  const autoSubmitted =
    Boolean(body.autoSubmitted) || Date.now() >= new Date(activeRow.expires_at).getTime();
  const { attempt, unlockedStep } = await gradeAndFinalizeExam(
    supabase,
    student,
    activeRow,
    autoSubmitted,
  );

  return c.json({ attempt, unlockedStep });
});

// ==================== ADMIN ROUTES ====================
app.get('/api/admin/overview', requireAuth('admin'), async (c) => {
  const supabase = getSupabase(c.env);
  const [snapshot, { data: stepRows }, questionRows] = await Promise.all([
    buildAdminLiveSnapshot(supabase),
    supabase.from('steps').select('*').order('step_number', { ascending: true }),
    fetchAllRows<DbQuestionRow>((from, to) =>
      supabase
        .from('questions')
        .select('*')
        .order('step_number', { ascending: true })
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    ),
  ]);

  return c.json({
    students: snapshot.students,
    steps: (stepRows || []).map((r) => mapStepRow(r as DbStepRow)),
    questions: questionRows.map((r) => mapQuestionRow(r)),
    recentAttempts: snapshot.attempts.slice(0, 40),
    activityLog: snapshot.activityLog,
  });
});

app.get('/api/admin/live-sync', requireAuth('admin'), async (c) => {
  const supabase = getSupabase(c.env);
  const snapshot = await buildAdminLiveSnapshot(supabase, false);
  return c.json({
    students: snapshot.students,
    activityLog: snapshot.activityLog,
  });
});

app.post('/api/admin/students', requireAuth('admin'), async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const username = sanitizeUsername(body.username).toLowerCase();
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const unlockedStep = Math.max(1, Number(body.unlockedStep) || 1);

  if (username.length < 3 || !/^[a-zA-Z0-9_.-]+$/.test(username)) {
    return c.json(
      { error: 'Username harus minimal 3 karakter (huruf, angka, titik, garis bawah).' },
      400,
    );
  }
  if (fullName.length < 2) {
    return c.json({ error: 'Nama lengkap siswa harus diisi.' }, 400);
  }
  if (password.length < 4) {
    return c.json({ error: 'Password minimal 4 karakter.' }, 400);
  }

  const supabase = getSupabase(c.env);
  const { data: existing } = await supabase
    .from('students')
    .select('username')
    .eq('username', username)
    .maybeSingle();

  if (existing) {
    return c.json({ error: 'Username sudah terdaftar.' }, 409);
  }

  const passwordHash = await hashPassword(password);
  const { error: insertErr } = await supabase.from('students').insert({
    username,
    full_name: fullName,
    password_hash: passwordHash,
    needs_setup: false,
    unlocked_step: unlockedStep,
    kicked_flag: false,
  });

  if (insertErr) {
    throw new Error(insertErr.message);
  }

  await appendActivityEvent(supabase, {
    type: 'CREATED_BY_ADMIN',
    username,
    fullName,
    detail: `Akun ditambahkan oleh Host (Step ${unlockedStep})`,
  });

  return c.json({ ok: true }, 201);
});

app.post('/api/admin/students/:username/reset-password', requireAuth('admin'), async (c) => {
  const username = sanitizeUsername(c.req.param('username')).toLowerCase();
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (newPassword.length < 4) {
    return c.json({ error: 'Password baru minimal 4 karakter.' }, 400);
  }

  const supabase = getSupabase(c.env);
  const { data: student } = await supabase
    .from('students')
    .select('username, full_name, needs_setup')
    .eq('username', username)
    .maybeSingle<{ username: string; full_name: string; needs_setup: boolean }>();

  if (!student) {
    return c.json({ error: 'Siswa tidak ditemukan.' }, 404);
  }
  if (student.needs_setup) {
    return c.json(
      {
        error:
          'Member ini belum mengaktivasi akun. Minta member membuat username & password di tab Aktivasi Member.',
      },
      400,
    );
  }

  const passwordHash = await hashPassword(newPassword);
  await supabase.from('students').update({ password_hash: passwordHash }).eq('username', username);

  return c.json({
    ok: true,
    message: `Password untuk ${student.full_name} berhasil direset.`,
  });
});

app.post('/api/admin/students/:username/kick', requireAuth('admin'), async (c) => {
  const username = sanitizeUsername(c.req.param('username')).toLowerCase();
  const supabase = getSupabase(c.env);

  const { data: student } = await supabase
    .from('students')
    .select('username, full_name')
    .eq('username', username)
    .maybeSingle<{ username: string; full_name: string }>();

  if (!student) {
    return c.json({ error: 'Siswa tidak ditemukan.' }, 404);
  }

  await Promise.all([
    supabase.from('students').update({ kicked_flag: true }).eq('username', username),
    supabase.from('active_exams').delete().eq('username', username),
    kickUserSessions(
      supabase,
      username,
      'Anda dikeluarkan dari sesi simulasi oleh Host (Anggi Sensei).',
    ),
    appendActivityEvent(supabase, {
      type: 'KICKED',
      username,
      fullName: student.full_name,
      detail: 'Dikeluarkan dari sesi oleh Host',
    }),
  ]);

  return c.json({
    ok: true,
    message: `Peserta ${student.full_name} telah dikeluarkan dari sesi simulasi.`,
  });
});

app.post('/api/admin/students/:username/step', requireAuth('admin'), async (c) => {
  const username = sanitizeUsername(c.req.param('username')).toLowerCase();
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const unlockedStep = Number(body.unlockedStep);

  const supabase = getSupabase(c.env);
  const { data: stepRows } = await supabase.from('steps').select('step_number');
  const maxAllowedStep = Math.max(
    12,
    ...(stepRows || []).map((s) => Number((s as { step_number: number }).step_number) || 1),
  );

  if (!Number.isInteger(unlockedStep) || unlockedStep < 1 || unlockedStep > maxAllowedStep) {
    return c.json(
      { error: `Akses Step harus bilangan bulat 1 sampai ${maxAllowedStep}.` },
      400,
    );
  }

  const { data: student } = await supabase
    .from('students')
    .select('username, full_name')
    .eq('username', username)
    .maybeSingle<{ username: string; full_name: string }>();

  if (!student) {
    return c.json({ error: 'Siswa tidak ditemukan.' }, 404);
  }

  await supabase.from('students').update({ unlocked_step: unlockedStep }).eq('username', username);

  return c.json({
    ok: true,
    unlockedStep,
    message: `Akses Step untuk ${student.full_name} diatur ke Step ${unlockedStep}.`,
  });
});

const MENU_LOCKS_ACTIVITY_USER = '__menu_locks__';

async function loadMenuLocks(
  supabase: ReturnType<typeof getSupabase>,
): Promise<Record<string, boolean>> {
  try {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('detail')
      .eq('username', MENU_LOCKS_ACTIVITY_USER)
      .order('timestamp', { ascending: false })
      .limit(1)
      .maybeSingle<{ detail: string | null }>();
    if (error || !data?.detail) return {};
    const parsed = JSON.parse(data.detail);
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'boolean') result[k] = v;
    }
    return result;
  } catch {
    return {};
  }
}

async function saveMenuLocks(
  supabase: ReturnType<typeof getSupabase>,
  locks: Record<string, boolean>,
): Promise<void> {
  await supabase
    .from('activity_logs')
    .delete()
    .eq('username', MENU_LOCKS_ACTIVITY_USER);
  const { error } = await supabase.from('activity_logs').insert({
    id: crypto.randomUUID(),
    type: 'LOGIN',
    username: MENU_LOCKS_ACTIVITY_USER,
    full_name: 'System Menu Locks',
    detail: JSON.stringify(locks),
    timestamp: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`Gagal menyimpan kunci menu: ${error.message}`);
  }
}

async function updateStudentsInBatches(
  supabase: ReturnType<typeof getSupabase>,
  rows: Array<{ username: string; saved_drafts: Record<string, unknown> | null }>,
  buildNextDrafts: (current: Record<string, unknown>) => Record<string, unknown>,
): Promise<void> {
  const BATCH_SIZE = 5;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      chunk.map((row) =>
        supabase
          .from('students')
          .update({ saved_drafts: buildNextDrafts(row.saved_drafts || {}) })
          .eq('username', row.username),
      ),
    );
    const failed = results.find((res) => res.error);
    if (failed?.error) {
      throw new Error(failed.error.message);
    }
  }
}

app.get('/api/menu-locks', requireAuth(), async (c) => {
  const auth = c.get('auth');
  const supabase = getSupabase(c.env);
  const locks = await loadMenuLocks(supabase);

  let userAccess = {
    irodoriApproved: true,
    manufactureApproved: true,
    toJunbiApproved: true,
  };

  if (auth.role === 'student') {
    const { data: student } = await supabase
      .from('students')
      .select('saved_drafts')
      .eq('username', auth.username)
      .maybeSingle<{ saved_drafts: Record<string, unknown> | null }>();
    const drafts = student?.saved_drafts || {};
    userAccess = {
      irodoriApproved: Boolean(drafts[IRODORI_APPROVAL_DRAFT_KEY]),
      manufactureApproved: Boolean(drafts[MANUFACTURE_APPROVAL_DRAFT_KEY]),
      toJunbiApproved: drafts[TO_JUNBI_LOCKED_DRAFT_KEY] !== true,
    };
  }

  return c.json({ locks, userAccess });
});

app.post('/api/admin/menu-locks', requireAuth('admin'), async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const key = typeof body.key === 'string' ? body.key.trim() : '';
  const locked = Boolean(body.locked);
  if (!key) {
    return c.json({ error: 'Key menu tidak valid.' }, 400);
  }
  const supabase = getSupabase(c.env);
  const locks = await loadMenuLocks(supabase);
  locks[key] = locked;
  await saveMenuLocks(supabase, locks);
  return c.json({ ok: true, key, locked, locks });
});

const HOST_PROFILE_ACTIVITY_USER = '__host_profile__';

async function loadHostProfile(
  supabase: ReturnType<typeof getSupabase>,
): Promise<{ avatarUrl?: string; bio?: string }> {
  try {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('detail')
      .eq('username', HOST_PROFILE_ACTIVITY_USER)
      .order('timestamp', { ascending: false })
      .limit(1)
      .maybeSingle<{ detail: string | null }>();
    if (error || !data?.detail) return {};
    const parsed = JSON.parse(data.detail) as { avatarUrl?: string; bio?: string };
    return {
      avatarUrl:
        typeof parsed?.avatarUrl === 'string' && parsed.avatarUrl.startsWith('data:image/')
          ? parsed.avatarUrl
          : undefined,
      bio: typeof parsed?.bio === 'string' && parsed.bio.trim() ? parsed.bio.trim() : undefined,
    };
  } catch {
    return {};
  }
}

async function saveHostProfile(
  supabase: ReturnType<typeof getSupabase>,
  profile: { avatarUrl?: string; bio?: string },
): Promise<void> {
  await supabase.from('activity_logs').delete().eq('username', HOST_PROFILE_ACTIVITY_USER);
  const { error } = await supabase.from('activity_logs').insert({
    id: crypto.randomUUID(),
    type: 'LOGIN',
    username: HOST_PROFILE_ACTIVITY_USER,
    full_name: 'Host Profile',
    detail: JSON.stringify(profile),
    timestamp: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`Gagal menyimpan profil Host: ${error.message}`);
  }
}

function buildTrackStats(
  track: LearningTrackId,
  records: TrackAttemptRecord[],
): TrackStatsSummary {
  const sortedAsc = [...records].sort(
    (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime(),
  );
  const totalAttempts = sortedAsc.length;
  if (totalAttempts === 0) {
    return {
      track,
      totalAttempts: 0,
      passedCount: 0,
      uniqueUnitsPassed: 0,
      avgPercentage: 0,
      bestPercentage: 0,
      worstPercentage: 0,
      latestPercentage: null,
      prevPercentage: null,
      trendDelta: 0,
      totalScorePoints: 0,
      history: [],
    };
  }

  let passedCount = 0;
  let sumPct = 0;
  let bestPct = 0;
  let worstPct = 100;
  let totalPoints = 0;
  const passedUnits = new Set<string>();

  for (const r of sortedAsc) {
    if (r.passed) {
      passedCount += 1;
      passedUnits.add(r.unitId || r.title);
    }
    sumPct += r.percentage;
    if (r.percentage > bestPct) bestPct = r.percentage;
    if (r.percentage < worstPct) worstPct = r.percentage;
    totalPoints += r.score;
  }

  const latest = sortedAsc[sortedAsc.length - 1];
  const prev = sortedAsc.length >= 2 ? sortedAsc[sortedAsc.length - 2] : null;
  const latestPct = latest.percentage;
  const prevPct = prev ? prev.percentage : null;

  return {
    track,
    totalAttempts,
    passedCount,
    uniqueUnitsPassed: passedUnits.size,
    avgPercentage: Math.round(sumPct / totalAttempts),
    bestPercentage: bestPct,
    worstPercentage: worstPct,
    latestPercentage: latestPct,
    prevPercentage: prevPct,
    trendDelta: prevPct !== null ? latestPct - prevPct : 0,
    totalScorePoints: totalPoints,
    history: sortedAsc.slice(-30),
  };
}

app.post('/api/profile/update', requireAuth(), async (c) => {
  const auth = c.get('auth');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const supabase = getSupabase(c.env);

  let nextAvatar: string | undefined;
  let removeAvatar = false;
  if (body.avatarUrl === null || body.avatarUrl === '') {
    removeAvatar = true;
  } else if (typeof body.avatarUrl === 'string') {
    const trimmed = body.avatarUrl.trim();
    if (!trimmed.startsWith('data:image/')) {
      return c.json({ error: 'Format foto profil tidak valid.' }, 400);
    }
    if (trimmed.length > 95_000) {
      return c.json({ error: 'Ukuran foto profil terlalu besar. Silakan pilih gambar lain.' }, 400);
    }
    nextAvatar = trimmed;
  }

  const hasBioField = Object.prototype.hasOwnProperty.call(body, 'bio');
  const nextBio =
    typeof body.bio === 'string' ? body.bio.trim().slice(0, 140) : undefined;

  if (auth.role === 'admin') {
    const current = await loadHostProfile(supabase);
    const updated = {
      avatarUrl: removeAvatar ? undefined : nextAvatar ?? current.avatarUrl,
      bio: hasBioField ? nextBio || undefined : current.bio,
    };
    await saveHostProfile(supabase, updated);
    return c.json({ ok: true, avatarUrl: updated.avatarUrl, bio: updated.bio });
  }

  const { data: student, error: fetchErr } = await supabase
    .from('students')
    .select('username, saved_drafts')
    .eq('username', auth.username)
    .maybeSingle<{ username: string; saved_drafts: Record<string, unknown> | null }>();

  if (fetchErr || !student) {
    return c.json({ error: 'Akun siswa tidak ditemukan.' }, 404);
  }

  const nextDrafts: Record<string, unknown> = { ...(student.saved_drafts || {}) };
  if (removeAvatar) {
    delete nextDrafts[AVATAR_DRAFT_KEY];
  } else if (nextAvatar) {
    nextDrafts[AVATAR_DRAFT_KEY] = nextAvatar;
  }

  if (hasBioField) {
    if (nextBio) {
      nextDrafts[BIO_DRAFT_KEY] = nextBio;
    } else {
      delete nextDrafts[BIO_DRAFT_KEY];
    }
  }

  const { error: updateErr } = await supabase
    .from('students')
    .update({ saved_drafts: nextDrafts })
    .eq('username', student.username);

  if (updateErr) {
    return c.json({ error: updateErr.message }, 500);
  }

  return c.json({
    ok: true,
    avatarUrl: extractAvatarUrl(nextDrafts),
    bio: extractProfileBio(nextDrafts),
  });
});

app.get('/api/community/overview', requireAuth(), async (c) => {
  const auth = c.get('auth');
  const supabase = getSupabase(c.env);

  const [
    { data: studentRows },
    attemptRows,
    { data: sessionRows },
    hostProfile,
  ] = await Promise.all([
    supabase
      .from('students')
      .select(
        'username, full_name, needs_setup, unlocked_step, created_at, last_active_at, saved_drafts',
      ),
    fetchAllRows<{
      id: string;
      username: string;
      full_name: string;
      step_number: number;
      step_title: string;
      score: number;
      max_score: number;
      passing_score: number;
      passed: boolean;
      duration_seconds_used: number;
      submitted_at: string;
    }>(
      (from, to) =>
        supabase
          .from('exam_attempts')
          .select(
            'id, username, full_name, step_number, step_title, score, max_score, passing_score, passed, duration_seconds_used, submitted_at',
          )
          .order('submitted_at', { ascending: false })
          .order('id', { ascending: true })
          .range(from, to),
      2,
    ),
    supabase
      .from('user_sessions')
      .select('username, role, last_seen_at, kicked, expires_at')
      .eq('kicked', false),
    loadHostProfile(supabase),
  ]);

  const now = Date.now();
  const onlineUsers = new Set<string>();
  for (const s of (sessionRows || []) as DbSessionRow[]) {
    if (
      now - new Date(s.last_seen_at).getTime() < 1000 * 60 * 5 &&
      now < new Date(s.expires_at).getTime()
    ) {
      onlineUsers.add(s.username);
    }
  }

  const toAttemptsByUser = new Map<string, TrackAttemptRecord[]>();
  const allRecentFeed: TrackAttemptRecord[] = [];

  for (const row of attemptRows || []) {
    const maxScore = row.max_score > 0 ? row.max_score : 250;
    const pct = Math.round((row.score / maxScore) * 100);
    const rec: TrackAttemptRecord = {
      id: row.id,
      username: row.username,
      fullName: row.full_name,
      track: 'to-junbi',
      category: 'step-cbt',
      unitId: `step-${row.step_number}`,
      title: row.step_title || `Step ${row.step_number}`,
      score: row.score,
      maxScore,
      percentage: pct,
      kkm: Math.round(((row.passing_score || 200) / maxScore) * 100),
      passed: Boolean(row.passed),
      durationSeconds: row.duration_seconds_used || 0,
      submittedAt: row.submitted_at,
    };
    const arr = toAttemptsByUser.get(row.username) || [];
    arr.push(rec);
    toAttemptsByUser.set(row.username, arr);
    allRecentFeed.push(rec);
  }

  const activeStudents = ((studentRows || []) as DbStudentRow[]).filter(
    (s) => !s.needs_setup,
  );

  const members: MemberCommunityProfile[] = activeStudents.map((s) => {
    const savedTrackAttempts = extractTrackAttempts(s.saved_drafts).map((item) => ({
      ...item,
      username: s.username,
      fullName: s.full_name,
    }));

    for (const item of savedTrackAttempts) {
      allRecentFeed.push(item);
    }

    const irodoriList = savedTrackAttempts.filter((x) => x.track === 'irodori');
    const manufactureList = savedTrackAttempts.filter((x) => x.track === 'manufacture');
    const toList = toAttemptsByUser.get(s.username) || [];

    return {
      username: s.username,
      fullName: s.full_name,
      role: 'student',
      avatarUrl: extractAvatarUrl(s.saved_drafts),
      bio: extractProfileBio(s.saved_drafts),
      unlockedStep: s.unlocked_step,
      online: onlineUsers.has(s.username),
      joinedAt: s.created_at,
      lastActiveAt: s.last_active_at,
      tracks: {
        irodori: buildTrackStats('irodori', irodoriList),
        toJunbi: buildTrackStats('to-junbi', toList),
        manufacture: buildTrackStats('manufacture', manufactureList),
      },
    };
  });

  // Sort members alphabetically for directory
  members.sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));

  const buildLeaderboard = (
    trackKey: 'irodori' | 'toJunbi' | 'manufacture',
    trackId: LearningTrackId,
  ): TrackLeaderboardItem[] => {
    const entries = members.map((m) => {
      const st = m.tracks[trackKey];
      return {
        rank: 0,
        username: m.username,
        fullName: m.fullName,
        avatarUrl: m.avatarUrl,
        bio: m.bio,
        track: trackId,
        uniqueUnitsPassed: st.uniqueUnitsPassed,
        passedCount: st.passedCount,
        totalAttempts: st.totalAttempts,
        avgPercentage: st.avgPercentage,
        bestPercentage: st.bestPercentage,
        latestPercentage: st.latestPercentage,
        trendDelta: st.trendDelta,
        totalScorePoints: st.totalScorePoints,
        lastActiveAt: m.lastActiveAt,
        isCurrentUser: auth.role === 'student' && m.username === auth.username,
      };
    });

    entries.sort((a, b) => {
      if (b.uniqueUnitsPassed !== a.uniqueUnitsPassed) {
        return b.uniqueUnitsPassed - a.uniqueUnitsPassed;
      }
      if (b.avgPercentage !== a.avgPercentage) {
        return b.avgPercentage - a.avgPercentage;
      }
      if (b.totalScorePoints !== a.totalScorePoints) {
        return b.totalScorePoints - a.totalScorePoints;
      }
      if (b.totalAttempts !== a.totalAttempts) {
        return b.totalAttempts - a.totalAttempts;
      }
      return a.fullName.localeCompare(b.fullName, 'id');
    });

    return entries.map((item, index) => ({
      ...item,
      rank: index + 1,
    }));
  };

  allRecentFeed.sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  );

  let currentUserProfile: CommunityOverviewResponse['currentUserProfile'] = {
    username: auth.username,
    fullName: auth.role === 'admin' ? 'Anggi Sensei' : auth.username,
    role: auth.role,
    avatarUrl: auth.role === 'admin' ? hostProfile.avatarUrl : undefined,
    bio: auth.role === 'admin' ? hostProfile.bio : undefined,
  };

  if (auth.role === 'student') {
    const me = members.find((m) => m.username === auth.username);
    if (me) {
      currentUserProfile = {
        username: me.username,
        fullName: me.fullName,
        role: 'student',
        avatarUrl: me.avatarUrl,
        bio: me.bio,
      };
    }
  } else {
    // Also add Host card at top of members directory so students can see Sensei's profile!
    members.unshift({
      username: auth.username,
      fullName: 'Anggi Sensei',
      role: 'admin',
      avatarUrl: hostProfile.avatarUrl,
      bio: hostProfile.bio || 'Pengajar & Host UCHIHA KURASU (アンギ先生)',
      unlockedStep: 40,
      online: true,
      joinedAt: new Date(0).toISOString(),
      lastActiveAt: new Date().toISOString(),
      tracks: {
        irodori: buildTrackStats('irodori', []),
        toJunbi: buildTrackStats('to-junbi', []),
        manufacture: buildTrackStats('manufacture', []),
      },
    });
  }

  // When a student fetches community overview, also include Host profile at index 0 of members directory if hostProfile exists
  if (auth.role === 'student') {
    members.unshift({
      username: 'sensei',
      fullName: 'Anggi Sensei',
      role: 'admin',
      avatarUrl: hostProfile.avatarUrl,
      bio: hostProfile.bio || 'Pengajar & Host UCHIHA KURASU (アンギ先生)',
      unlockedStep: 40,
      online: Array.from(onlineUsers).length > 0,
      joinedAt: new Date(0).toISOString(),
      lastActiveAt: null,
      tracks: {
        irodori: buildTrackStats('irodori', []),
        toJunbi: buildTrackStats('to-junbi', []),
        manufacture: buildTrackStats('manufacture', []),
      },
    });
  }

  const responsePayload: CommunityOverviewResponse = {
    currentUserProfile,
    members,
    leaderboards: {
      irodori: buildLeaderboard('irodori', 'irodori'),
      toJunbi: buildLeaderboard('toJunbi', 'to-junbi'),
      manufacture: buildLeaderboard('manufacture', 'manufacture'),
    },
    recentTrackFeed: allRecentFeed.slice(0, 80),
  };

  return c.json(responsePayload);
});

app.post('/api/irodori/submit-score', requireAuth(), async (c) => {
  const auth = c.get('auth');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const supabase = getSupabase(c.env);

  const score = Math.max(0, Math.round(Number(body.score ?? 0)));
  const maxScore = Math.max(1, Math.round(Number(body.maxScore ?? 1)));
  const exactPct = (score / maxScore) * 100;
  const percentage = Math.round(exactPct);
  const kkm = 80;
  const passed = exactPct >= kkm;
  const durationSeconds = Math.max(0, Math.round(Number(body.durationSeconds ?? 0)));
  const unitId = String(body.unitId ?? body.bab ?? 'irodori-unit');
  const title = String(body.title ?? unitId);
  const category = String(body.category ?? 'renshuu');
  const submittedAt = String(body.submittedAt ?? new Date().toISOString());

  let fullName = auth.role === 'admin' ? 'Anggi Sensei (Host)' : auth.username;

  if (auth.role === 'student') {
    const { data: student } = await supabase
      .from('students')
      .select('username, full_name, saved_drafts')
      .eq('username', auth.username)
      .maybeSingle<{ username: string; full_name: string; saved_drafts: Record<string, unknown> | null }>();

    if (student) {
      fullName = student.full_name;
      const prevHistory = extractTrackAttempts(student.saved_drafts);
      const newRecord: TrackAttemptRecord = {
        id: crypto.randomUUID(),
        username: student.username,
        fullName: student.full_name,
        track: 'irodori',
        category,
        unitId,
        title,
        score,
        maxScore,
        percentage,
        kkm,
        passed,
        durationSeconds,
        submittedAt,
      };
      const nextDrafts: Record<string, unknown> = {
        ...(student.saved_drafts || {}),
        [TRACK_ATTEMPTS_DRAFT_KEY]: [...prevHistory, newRecord].slice(-120),
      };
      await supabase
        .from('students')
        .update({
          saved_drafts: nextDrafts,
          last_active_at: new Date().toISOString(),
        })
        .eq('username', student.username);
    }
  }

  await appendActivityEvent(supabase, {
    type: 'EXAM_SUBMITTED',
    username: auth.username,
    fullName,
    score,
    passed,
    detail: `[いろどり] Selesai ${title}: ${score}/${maxScore} (${percentage}%) · ${passed ? 'LULUS' : 'TIDAK LULUS'}`,
  });

  return c.json({ ok: true, passed, percentage });
});

const MANUFACTURE_SCORE_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbzLMFqQLhFm55K709_Cvk-S5376uxonORGP9BRMU4MoBKcWsWr20im5QysjYQfOu0P9nw/exec';

app.post('/api/manufacture/submit-score', requireAuth(), async (c) => {
  const auth = c.get('auth');
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const supabase = getSupabase(c.env);

  let fullName = auth.username;
  let studentDrafts: Record<string, unknown> | null = null;
  if (auth.role === 'admin') {
    fullName = 'Anggi Sensei (Host)';
  } else {
    const { data: student } = await supabase
      .from('students')
      .select('full_name, saved_drafts')
      .eq('username', auth.username)
      .maybeSingle<{ full_name: string; saved_drafts: Record<string, unknown> | null }>();
    if (student?.full_name) {
      fullName = student.full_name;
    }
    studentDrafts = student?.saved_drafts || null;
  }

  const score = Math.max(0, Math.round(Number(body.score ?? 0)));
  const maxScore = Math.max(0, Math.round(Number(body.maxScore ?? 0)));
  const exactPct = maxScore > 0 ? (score / maxScore) * 100 : 0;
  const percentage = Math.round(exactPct);
  const kkm = 80;
  const passed = maxScore > 0 && exactPct >= kkm;
  const durationSeconds = Math.max(0, Math.round(Number(body.durationSeconds ?? 0)));
  const submittedAt = String(body.submittedAt ?? new Date().toISOString());
  const categoryStr = String(body.category ?? '');
  const babStr = String(body.bab ?? '');
  const titleStr = String(body.title ?? '');

  if (auth.role === 'student' && maxScore > 0) {
    const prevHistory = extractTrackAttempts(studentDrafts);
    const newRecord: TrackAttemptRecord = {
      id: crypto.randomUUID(),
      username: auth.username,
      fullName,
      track: 'manufacture',
      category: categoryStr,
      unitId: babStr || titleStr,
      title: titleStr || babStr,
      score,
      maxScore,
      percentage,
      kkm,
      passed,
      durationSeconds,
      submittedAt,
    };
    const nextDrafts: Record<string, unknown> = {
      ...(studentDrafts || {}),
      [TRACK_ATTEMPTS_DRAFT_KEY]: [...prevHistory, newRecord].slice(-120),
    };
    await supabase
      .from('students')
      .update({
        saved_drafts: nextDrafts,
        last_active_at: new Date().toISOString(),
      })
      .eq('username', auth.username);
  }

  if (maxScore > 0) {
    await appendActivityEvent(supabase, {
      type: 'EXAM_SUBMITTED',
      username: auth.username,
      fullName,
      score,
      passed,
      detail: `[Manufacture] Selesai ${titleStr || babStr}: ${score}/${maxScore} (${percentage}%) · ${passed ? 'LULUS' : 'TIDAK LULUS'}`,
    });
  }

  const payload = {
    source: 'UCHIHA_KURASU_MANUFACTURE',
    username: auth.username,
    nama: fullName,
    fullName,
    name: fullName,
    role: auth.role,
    category: categoryStr,
    bab: babStr,
    title: titleStr,
    score,
    maxScore,
    percentage,
    kkm,
    passed,
    status: passed ? 'LULUS' : 'TIDAK LULUS',
    durationSeconds,
    wrongCount: Number(body.wrongCount ?? Math.max(0, maxScore - score)),
    submittedAt,
  };

  try {
    const res = await fetch(MANUFACTURE_SCORE_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'follow',
    });
    const rawText = await res.text().catch(() => '');
    let parsed: { ok?: boolean; error?: string } | null = null;
    try {
      parsed = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string }) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok || parsed?.ok === false) {
      return c.json({
        ok: true,
        synced: false,
        statusCode: res.status,
        error: parsed?.error || `HTTP ${res.status}`,
      });
    }
    return c.json({ ok: true, synced: true });
  } catch (err) {
    return c.json({
      ok: true,
      synced: false,
      error: err instanceof Error ? err.message : 'Gagal mengirim ke Google Apps Script.',
    });
  }
});

app.post('/api/admin/students/:username/irodori-access', requireAuth('admin'), async (c) => {
  const rawParam = sanitizeUsername(c.req.param('username')).toLowerCase();
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const approved = Boolean(body.approved);
  const supabase = getSupabase(c.env);

  if (rawParam === '__all__') {
    const { data: allStudents, error: fetchErr } = await supabase
      .from('students')
      .select('username, saved_drafts');
    if (fetchErr) {
      return c.json({ error: fetchErr.message }, 500);
    }
    try {
      await updateStudentsInBatches(
        supabase,
        (allStudents || []) as Array<{ username: string; saved_drafts: Record<string, unknown> | null }>,
        (current) => {
          const nextDrafts: Record<string, unknown> = { ...current };
          if (approved) {
            nextDrafts[IRODORI_APPROVAL_DRAFT_KEY] = true;
          } else {
            delete nextDrafts[IRODORI_APPROVAL_DRAFT_KEY];
          }
          return nextDrafts;
        },
      );
      const locks = await loadMenuLocks(supabase);
      locks['root:irodori'] = !approved;
      await saveMenuLocks(supabase, locks);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : 'Gagal memperbarui akses Irodori.' },
        500,
      );
    }
    return c.json({
      ok: true,
      irodoriApproved: approved,
      message: approved
        ? 'Akses menu いろどり dibuka untuk seluruh peserta.'
        : 'Akses menu いろどり dikunci untuk seluruh peserta.',
    });
  }

  const { data: student } = await supabase
    .from('students')
    .select('username, full_name, saved_drafts')
    .eq('username', rawParam)
    .maybeSingle<{ username: string; full_name: string; saved_drafts: Record<string, unknown> | null }>();

  if (!student) {
    return c.json({ error: 'Siswa tidak ditemukan.' }, 404);
  }

  const nextDrafts: Record<string, unknown> = { ...(student.saved_drafts || {}) };
  if (approved) {
    nextDrafts[IRODORI_APPROVAL_DRAFT_KEY] = true;
  } else {
    delete nextDrafts[IRODORI_APPROVAL_DRAFT_KEY];
  }

  const { error: updateErr } = await supabase
    .from('students')
    .update({ saved_drafts: nextDrafts })
    .eq('username', student.username);

  if (updateErr) {
    return c.json({ error: updateErr.message }, 500);
  }

  return c.json({
    ok: true,
    irodoriApproved: approved,
    message: approved
      ? `Akses menu いろどり telah disetujui untuk ${student.full_name}.`
      : `Akses menu いろどり untuk ${student.full_name} telah dikunci kembali.`,
  });
});

app.post('/api/admin/students/:username/manufacture-access', requireAuth('admin'), async (c) => {
  const rawParam = sanitizeUsername(c.req.param('username')).toLowerCase();
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const approved = Boolean(body.approved);
  const supabase = getSupabase(c.env);

  if (rawParam === '__all__') {
    const { data: allStudents, error: fetchErr } = await supabase
      .from('students')
      .select('username, saved_drafts');
    if (fetchErr) {
      return c.json({ error: fetchErr.message }, 500);
    }
    try {
      await updateStudentsInBatches(
        supabase,
        (allStudents || []) as Array<{ username: string; saved_drafts: Record<string, unknown> | null }>,
        (current) => {
          const nextDrafts: Record<string, unknown> = { ...current };
          if (approved) {
            nextDrafts[MANUFACTURE_APPROVAL_DRAFT_KEY] = true;
          } else {
            delete nextDrafts[MANUFACTURE_APPROVAL_DRAFT_KEY];
          }
          return nextDrafts;
        },
      );
      const locks = await loadMenuLocks(supabase);
      locks['root:manufacture'] = !approved;
      await saveMenuLocks(supabase, locks);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : 'Gagal memperbarui akses Manufacture.' },
        500,
      );
    }
    return c.json({
      ok: true,
      manufactureApproved: approved,
      message: approved
        ? 'Akses menu Manufacture dibuka untuk seluruh peserta.'
        : 'Akses menu Manufacture dikunci untuk seluruh peserta.',
    });
  }

  const { data: student } = await supabase
    .from('students')
    .select('username, full_name, saved_drafts')
    .eq('username', rawParam)
    .maybeSingle<{ username: string; full_name: string; saved_drafts: Record<string, unknown> | null }>();

  if (!student) {
    return c.json({ error: 'Siswa tidak ditemukan.' }, 404);
  }

  const nextDrafts: Record<string, unknown> = { ...(student.saved_drafts || {}) };
  if (approved) {
    nextDrafts[MANUFACTURE_APPROVAL_DRAFT_KEY] = true;
  } else {
    delete nextDrafts[MANUFACTURE_APPROVAL_DRAFT_KEY];
  }

  const { error: updateErr } = await supabase
    .from('students')
    .update({ saved_drafts: nextDrafts })
    .eq('username', student.username);

  if (updateErr) {
    return c.json({ error: updateErr.message }, 500);
  }

  return c.json({
    ok: true,
    manufactureApproved: approved,
    message: approved
      ? `Akses menu Manufacture telah disetujui untuk ${student.full_name}.`
      : `Akses menu Manufacture untuk ${student.full_name} telah dikunci kembali.`,
  });
});

app.post('/api/admin/students/:username/to-junbi-access', requireAuth('admin'), async (c) => {
  const rawParam = sanitizeUsername(c.req.param('username')).toLowerCase();
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const approved = Boolean(body.approved);
  const supabase = getSupabase(c.env);

  if (rawParam === '__all__') {
    const { data: allStudents, error: fetchErr } = await supabase
      .from('students')
      .select('username, saved_drafts');
    if (fetchErr) {
      return c.json({ error: fetchErr.message }, 500);
    }
    try {
      await updateStudentsInBatches(
        supabase,
        (allStudents || []) as Array<{ username: string; saved_drafts: Record<string, unknown> | null }>,
        (current) => {
          const nextDrafts: Record<string, unknown> = { ...current };
          if (approved) {
            delete nextDrafts[TO_JUNBI_LOCKED_DRAFT_KEY];
          } else {
            nextDrafts[TO_JUNBI_LOCKED_DRAFT_KEY] = true;
          }
          return nextDrafts;
        },
      );
      const locks = await loadMenuLocks(supabase);
      locks['root:to-junbi'] = !approved;
      await saveMenuLocks(supabase, locks);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : 'Gagal memperbarui akses TO 準備.' },
        500,
      );
    }
    return c.json({
      ok: true,
      toJunbiApproved: approved,
      message: approved
        ? 'Akses menu TO 準備 dibuka untuk seluruh peserta.'
        : 'Akses menu TO 準備 dikunci untuk seluruh peserta.',
    });
  }

  const { data: student } = await supabase
    .from('students')
    .select('username, full_name, saved_drafts')
    .eq('username', rawParam)
    .maybeSingle<{ username: string; full_name: string; saved_drafts: Record<string, unknown> | null }>();

  if (!student) {
    return c.json({ error: 'Siswa tidak ditemukan.' }, 404);
  }

  const nextDrafts: Record<string, unknown> = { ...(student.saved_drafts || {}) };
  if (approved) {
    delete nextDrafts[TO_JUNBI_LOCKED_DRAFT_KEY];
  } else {
    nextDrafts[TO_JUNBI_LOCKED_DRAFT_KEY] = true;
  }

  const { error: updateErr } = await supabase
    .from('students')
    .update({ saved_drafts: nextDrafts })
    .eq('username', student.username);

  if (updateErr) {
    return c.json({ error: updateErr.message }, 500);
  }

  return c.json({
    ok: true,
    toJunbiApproved: approved,
    message: approved
      ? `Akses menu TO 準備 telah dibuka untuk ${student.full_name}.`
      : `Akses menu TO 準備 untuk ${student.full_name} telah dikunci.`,
  });
});

app.delete('/api/admin/students/:username', requireAuth('admin'), async (c) => {
  const username = sanitizeUsername(c.req.param('username')).toLowerCase();
  const supabase = getSupabase(c.env);

  const { data: student } = await supabase
    .from('students')
    .select('username, member_id')
    .eq('username', username)
    .maybeSingle<{ username: string; member_id: string | null }>();

  if (!student) {
    return c.json({ error: 'Siswa tidak ditemukan.' }, 404);
  }

  if (student.member_id) {
    await supabase
      .from('deleted_seeded_members')
      .upsert({ member_id: student.member_id }, { onConflict: 'member_id' });
  }

  await deleteUserSessions(supabase, username);
  await supabase.from('students').delete().eq('username', username);
  return c.json({
    ok: true,
    deleted: {
      username: student.username,
      memberId: student.member_id,
    },
  });
});

app.post('/api/admin/steps', requireAuth('admin'), async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const supabase = getSupabase(c.env);

  const { data: existingSteps } = await supabase
    .from('steps')
    .select('*')
    .order('step_number', { ascending: true });

  const currentList = (existingSteps || []) as DbStepRow[];
  const nextNumber =
    Number(body.stepNumber) ||
    (currentList.length > 0 ? Math.max(...currentList.map((s) => s.step_number)) + 1 : 1);

  const title =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim()
      : `Step ${nextNumber} — Paket Simulasi JFT-Basic`;
  const subtitle =
    typeof body.subtitle === 'string' && body.subtitle.trim()
      ? body.subtitle.trim()
      : `Terbuka setelah lulus Step ${nextNumber - 1} (≥ 220/250)`;
  const durationMinutes = Math.max(5, Math.min(180, Number(body.durationMinutes) || 60));
  const passingScore = Math.max(220, Math.min(250, Number(body.passingScore) || 220));
  const maxScore = Math.max(50, Number(body.maxScore) || 250);

  await supabase.from('steps').upsert(
    {
      step_number: nextNumber,
      title,
      subtitle,
      duration_minutes: durationMinutes,
      passing_score: passingScore,
      max_score: maxScore,
    },
    { onConflict: 'step_number' },
  );

  const { data: updatedSteps } = await supabase
    .from('steps')
    .select('*')
    .order('step_number', { ascending: true });

  return c.json(
    {
      ok: true,
      steps: (updatedSteps || []).map((r) => mapStepRow(r as DbStepRow)),
    },
    201,
  );
});

app.post('/api/admin/upload-media', requireAuth('admin'), async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const filename = typeof body.filename === 'string' ? body.filename : '';
  const dataBase64 = typeof body.dataBase64 === 'string' ? body.dataBase64 : '';
  if (!filename || !dataBase64) {
    return c.json({ error: 'File media dan nama file wajib disertakan.' }, 400);
  }

  const extMatch = filename.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';
  const contentType = ALLOWED_MEDIA_EXT[ext];
  if (!contentType) {
    return c.json(
      {
        error:
          'Format file tidak didukung. Gunakan PDF untuk dokumen, JPG/PNG/WEBP untuk gambar, atau MP3/WAV/M4A/OGG/WEBM untuk audio.',
      },
      400,
    );
  }

  let bytes: Uint8Array;
  try {
    bytes = decodeBase64Bytes(dataBase64);
  } catch {
    return c.json({ error: 'Format base64 media tidak valid.' }, 400);
  }

  if (bytes.byteLength === 0 || bytes.byteLength > 20 * 1024 * 1024) {
    return c.json({ error: 'Ukuran file maksimal 20 MB.' }, 400);
  }

  const safeName = `${crypto.randomUUID()}.${ext}`;
  const supabase = getSupabase(c.env);
  const { error: uploadErr } = await supabase.storage
    .from('exam-media')
    .upload(safeName, bytes, { contentType, upsert: false });

  if (uploadErr) {
    throw new Error(`Gagal mengunggah media ke Supabase Storage: ${uploadErr.message}`);
  }

  return c.json(
    {
      url: `/api/media/${safeName}`,
      mimeType: contentType,
      bytes: bytes.byteLength,
    },
    201,
  );
});

app.post('/api/admin/questions', requireAuth('admin'), async (c) => {
  const q = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const stepNumber = Number(q.stepNumber ?? q.step) || 1;
  const section = normalizeSection(q.section);
  const promptJp =
    typeof (q.promptJp ?? q.questionText) === 'string'
      ? String(q.promptJp ?? q.questionText).trim()
      : '';
  const promptId = typeof q.promptId === 'string' ? q.promptId.trim() : '';
  const options: string[] = Array.isArray(q.options)
    ? q.options.map((o: unknown) =>
        typeof o === 'object' && o !== null && 'text' in o
          ? String((o as { text: unknown }).text).trim()
          : String(o).trim(),
      )
    : [];
  const optionImages: (string | null)[] | undefined = Array.isArray(q.optionImages)
    ? q.optionImages.map((img: unknown) => sanitizeMediaUrl(img) ?? null)
    : undefined;
  const correctIndex = Number(q.correctIndex);
  const explanation = typeof q.explanation === 'string' ? q.explanation.trim() : '';

  if (
    !promptJp ||
    options.length < 2 ||
    options.length > 4 ||
    options.some((o, idx) => !o && !optionImages?.[idx])
  ) {
    return c.json(
      { error: 'Teks soal dan pilihan jawaban (minimal 2, maksimal 4) wajib diisi.' },
      400,
    );
  }
  if (Number.isNaN(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
    return c.json({ error: 'Kunci jawaban tidak sesuai dengan jumlah pilihan.' }, 400);
  }
  if (!explanation) {
    return c.json({ error: 'Penjelasan konkret jawaban wajib diisi untuk evaluasi siswa.' }, 400);
  }

  const wrongReasons: Record<string, string> | undefined =
    q.wrongReasons && typeof q.wrongReasons === 'object'
      ? Object.fromEntries(
          Object.entries(q.wrongReasons as Record<string, unknown>)
            .filter(([, val]) => typeof val === 'string' && val.trim().length > 0)
            .map(([k, val]) => [k.toUpperCase(), String(val).trim()]),
        )
      : undefined;

  const newQuestion: Question = {
    id: `q-${crypto.randomUUID().slice(0, 8)}`,
    stepNumber,
    section,
    points: Number(q.points) > 0 ? Number(q.points) : undefined,
    promptJp,
    promptId,
    highlightTargets: cleanHighlightTargets(q.highlightTargets),
    options,
    optionImages: optionImages && optionImages.some(Boolean) ? optionImages : undefined,
    correctIndex,
    explanation,
    wrongReasons: wrongReasons && Object.keys(wrongReasons).length > 0 ? wrongReasons : undefined,
    optionExplanations:
      Array.isArray(q.optionExplanations) && q.optionExplanations.length === options.length
        ? q.optionExplanations.map((v: unknown) => String(v || ''))
        : undefined,
    imageUrl: sanitizeMediaUrl(q.imageUrl),
    imageCaption:
      typeof q.imageCaption === 'string' && q.imageCaption.trim()
        ? q.imageCaption.trim()
        : undefined,
    imageQualityMode: 'original_hd',
    audioUrl: sanitizeMediaUrl(q.audioUrl),
    audioScriptJp:
      typeof q.audioScriptJp === 'string' && q.audioScriptJp.trim()
        ? q.audioScriptJp.trim()
        : undefined,
    maxAudioPlays: Number(q.maxAudioPlays) > 0 ? Number(q.maxAudioPlays) : undefined,
  };

  const supabase = getSupabase(c.env);
  await supabase.from('steps').upsert(
    {
      step_number: stepNumber,
      title: `Step ${stepNumber} — Paket Simulasi JFT-Basic`,
      subtitle: `Terbuka setelah lulus Step ${Math.max(1, stepNumber - 1)} (≥ 220/250)`,
      duration_minutes: 60,
      passing_score: 220,
      max_score: 250,
    },
    { onConflict: 'step_number', ignoreDuplicates: true },
  );

  const { count } = await supabase
    .from('questions')
    .select('id', { count: 'exact', head: true })
    .eq('step_number', stepNumber);

  const { error: insertErr } = await supabase
    .from('questions')
    .insert(questionToDbRow(newQuestion, (count ?? 0) + 1));

  if (insertErr) {
    throw new Error(insertErr.message);
  }

  return c.json({ ok: true, question: newQuestion }, 201);
});

app.put('/api/admin/questions/:id', requireAuth('admin'), async (c) => {
  const id = String(c.req.param('id'));
  const supabase = getSupabase(c.env);

  const { data: existingRow } = await supabase
    .from('questions')
    .select('*')
    .eq('id', id)
    .maybeSingle<DbQuestionRow>();

  if (!existingRow) {
    return c.json({ error: 'Soal tidak ditemukan.' }, 404);
  }

  const existing = mapQuestionRow(existingRow);
  const q = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;

  const stepNumber = q.stepNumber !== undefined ? Number(q.stepNumber) || existing.stepNumber : existing.stepNumber;
  const section = q.section !== undefined ? normalizeSection(q.section) : existing.section;
  const promptJp =
    typeof q.promptJp === 'string' ? q.promptJp.trim() : existing.promptJp;
  const promptId =
    typeof q.promptId === 'string' ? q.promptId.trim() : existing.promptId || '';
  const options: string[] = Array.isArray(q.options)
    ? q.options.map((o: unknown) => String(o ?? '').trim())
    : existing.options;
  const optionImages: (string | null)[] | undefined =
    q.optionImages === null
      ? undefined
      : Array.isArray(q.optionImages)
        ? q.optionImages.map((img: unknown) => sanitizeMediaUrl(img) ?? null)
        : existing.optionImages;
  const correctIndex =
    q.correctIndex !== undefined ? Number(q.correctIndex) : existing.correctIndex;
  const explanation =
    typeof q.explanation === 'string' ? q.explanation.trim() : existing.explanation;

  if (
    !promptJp ||
    options.length < 2 ||
    options.length > 4 ||
    options.some((o, idx) => !o && !optionImages?.[idx])
  ) {
    return c.json(
      { error: 'Teks soal dan pilihan jawaban (minimal 2, maksimal 4) wajib diisi.' },
      400,
    );
  }
  if (Number.isNaN(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
    return c.json({ error: 'Kunci jawaban tidak sesuai dengan jumlah pilihan.' }, 400);
  }
  if (!explanation) {
    return c.json({ error: 'Penjelasan kunci benar wajib diisi.' }, 400);
  }

  const updated: Question = {
    ...existing,
    stepNumber,
    section,
    points: q.points !== undefined ? (Number(q.points) > 0 ? Number(q.points) : undefined) : existing.points,
    promptJp,
    promptId,
    highlightTargets:
      q.highlightTargets !== undefined
        ? cleanHighlightTargets(q.highlightTargets)
        : existing.highlightTargets,
    options,
    optionImages: optionImages && optionImages.some(Boolean) ? optionImages : undefined,
    correctIndex,
    explanation,
    imageUrl: q.imageUrl !== undefined ? sanitizeMediaUrl(q.imageUrl) : existing.imageUrl,
    imageCaption:
      q.imageCaption !== undefined
        ? typeof q.imageCaption === 'string' && q.imageCaption.trim()
          ? q.imageCaption.trim()
          : undefined
        : existing.imageCaption,
    audioUrl: q.audioUrl !== undefined ? sanitizeMediaUrl(q.audioUrl) : existing.audioUrl,
    audioScriptJp:
      q.audioScriptJp !== undefined
        ? typeof q.audioScriptJp === 'string' && q.audioScriptJp.trim()
          ? q.audioScriptJp.trim()
          : undefined
        : existing.audioScriptJp,
    maxAudioPlays:
      q.maxAudioPlays !== undefined
        ? Number(q.maxAudioPlays) > 0
          ? Number(q.maxAudioPlays)
          : undefined
        : existing.maxAudioPlays,
  };

  const { error: updateErr } = await supabase
    .from('questions')
    .update(questionToDbRow(updated, existingRow.sort_order))
    .eq('id', id);

  if (updateErr) {
    throw new Error(updateErr.message);
  }

  return c.json({ ok: true, question: updated });
});

app.post('/api/admin/questions/import', requireAuth('admin'), async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as
    | Record<string, unknown>
    | Record<string, unknown>[];
  const bodyObj = Array.isArray(body) ? null : body;
  const examMetadata =
    bodyObj?.examMetadata && typeof bodyObj.examMetadata === 'object'
      ? (bodyObj.examMetadata as Record<string, unknown>)
      : null;
  const defaultStep = Number(examMetadata?.step ?? bodyObj?.stepNumber ?? bodyObj?.chapter) || 1;
  const items = Array.isArray(bodyObj?.questions)
    ? (bodyObj.questions as Record<string, unknown>[])
    : Array.isArray(bodyObj?.items)
      ? (bodyObj.items as Record<string, unknown>[])
      : Array.isArray(body)
        ? body
        : [];

  if (items.length === 0) {
    return c.json({ error: 'Tidak ada data soal yang dikirim untuk diimpor.' }, 400);
  }

  const supabase = getSupabase(c.env);

  if (examMetadata) {
    const stepNum = Number(examMetadata.step) || defaultStep;
    const stepTitle =
      typeof examMetadata.title === 'string' && examMetadata.title.trim()
        ? examMetadata.title.trim()
        : `Step ${stepNum} — Simulasi JFT-Basic`;
    const durationMinutes =
      Number(examMetadata.durationMinutes) > 0 ? Number(examMetadata.durationMinutes) : 60;
    const passingScore =
      Number(examMetadata.passingScore) > 0 ? Number(examMetadata.passingScore) : 220;
    const maxScore = Number(examMetadata.maxScore) > 0 ? Number(examMetadata.maxScore) : 250;

    await supabase.from('steps').upsert(
      {
        step_number: stepNum,
        title: stepTitle,
        subtitle: `Diunggah oleh ${String(examMetadata.author || 'Anggi Sensei')}`,
        duration_minutes: durationMinutes,
        passing_score: passingScore,
        max_score: maxScore,
      },
      { onConflict: 'step_number' },
    );
  }

  const keyMap: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
  const keyOrder = ['A', 'B', 'C', 'D'];
  const rowsToUpsert: ReturnType<typeof questionToDbRow>[] = [];
  const stepNumbersSeen = new Set<number>();

  items.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const promptJp = String(raw.questionText ?? raw.promptJp ?? raw.titleJp ?? '').trim();
    const promptId =
      typeof raw.promptId === 'string'
        ? raw.promptId.trim()
        : typeof raw.meaningId === 'string'
          ? raw.meaningId.trim()
          : '';

    let options: string[] = [];
    let optionImages: (string | null)[] | undefined = Array.isArray(raw.optionImages)
      ? raw.optionImages.map((img: unknown) => sanitizeMediaUrl(img) ?? null)
      : undefined;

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
          (opt: { key?: unknown; text?: unknown; imageUrl?: unknown }, optIdx: number) => {
            const k =
              typeof opt.key === 'string' ? opt.key.trim().toUpperCase() : keyOrder[optIdx];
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
      options.some((o, optIdx) => !o && !optionImages?.[optIdx]) ||
      Number.isNaN(correctIndex)
    ) {
      return;
    }

    const clampedCorrect = Math.max(0, Math.min(options.length - 1, correctIndex));
    const section = normalizeSection(raw.section);
    const stepNumber = Number(raw.step ?? raw.stepNumber ?? raw.chapter) || defaultStep;
    stepNumbersSeen.add(stepNumber);

    const evalObj =
      raw.evaluation && typeof raw.evaluation === 'object'
        ? (raw.evaluation as Record<string, unknown>)
        : null;
    const explanation =
      String(evalObj?.correctExplanation ?? raw.explanation ?? '').trim() ||
      `Jawaban yang benar adalah pilihan ${keyOrder[clampedCorrect]}.`;

    const wrongReasonsObj: Record<string, string> = {};
    const wrSource = evalObj?.wrongReasons ?? raw.wrongReasons;
    if (wrSource && typeof wrSource === 'object') {
      for (const [k, val] of Object.entries(wrSource as Record<string, unknown>)) {
        if (typeof val === 'string' && val.trim()) {
          wrongReasonsObj[k.trim().toUpperCase()] = val.trim();
        }
      }
    }

    const optionExplanations: string[] | undefined =
      Object.keys(wrongReasonsObj).length > 0
        ? options.map((_, optIdx) => wrongReasonsObj[keyOrder[optIdx]] || '')
        : Array.isArray(raw.optionExplanations) && raw.optionExplanations.length === options.length
          ? raw.optionExplanations.map((v: unknown) => String(v || ''))
          : undefined;

    const mediaObj =
      raw.media && typeof raw.media === 'object'
        ? (raw.media as Record<string, unknown>)
        : null;
    const imageUrl = sanitizeMediaUrl(mediaObj?.imageUrl ?? raw.imageUrl);
    const audioUrl = sanitizeMediaUrl(mediaObj?.audioUrl ?? raw.audioUrl);
    const maxAudioPlaysRaw = mediaObj?.maxAudioPlays ?? raw.maxAudioPlays;
    const maxAudioPlays = Number(maxAudioPlaysRaw) > 0 ? Number(maxAudioPlaysRaw) : undefined;
    const imageQualityMode =
      typeof mediaObj?.imageQualityMode === 'string' ? mediaObj.imageQualityMode : 'original_hd';

    const providedId =
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : `q-${crypto.randomUUID().slice(0, 8)}`;

    const built: Question = {
      id: providedId,
      stepNumber,
      section,
      points: Number(raw.points) > 0 ? Number(raw.points) : undefined,
      promptJp,
      promptId,
      highlightTargets: cleanHighlightTargets(raw.highlightTargets),
      options,
      optionImages: optionImages && optionImages.some(Boolean) ? optionImages : undefined,
      correctIndex: clampedCorrect,
      explanation,
      wrongReasons: Object.keys(wrongReasonsObj).length > 0 ? wrongReasonsObj : undefined,
      optionExplanations,
      imageUrl,
      imageCaption:
        typeof raw.imageCaption === 'string' && raw.imageCaption.trim()
          ? raw.imageCaption.trim()
          : undefined,
      imageQualityMode,
      audioUrl,
      audioScriptJp:
        typeof raw.audioScriptJp === 'string' && raw.audioScriptJp.trim()
          ? raw.audioScriptJp.trim()
          : undefined,
      maxAudioPlays,
    };

    rowsToUpsert.push(questionToDbRow(built, 1000 + idx));
  });

  for (const stepNum of stepNumbersSeen) {
    await supabase.from('steps').upsert(
      {
        step_number: stepNum,
        title: `Step ${stepNum} — Paket Simulasi JFT-Basic`,
        subtitle: `Terbuka setelah lulus Step ${Math.max(1, stepNum - 1)} (≥ 220/250)`,
        duration_minutes: 60,
        passing_score: 220,
        max_score: 250,
      },
      { onConflict: 'step_number', ignoreDuplicates: true },
    );
  }

  if (rowsToUpsert.length > 0) {
    const { error: upsertErr } = await supabase
      .from('questions')
      .upsert(rowsToUpsert, { onConflict: 'id' });
    if (upsertErr) {
      throw new Error(upsertErr.message);
    }
  }

  return c.json({ ok: true, importedCount: rowsToUpsert.length }, 201);
});

app.delete('/api/admin/questions/:id', requireAuth('admin'), async (c) => {
  const id = String(c.req.param('id'));
  const supabase = getSupabase(c.env);
  const { data: deleted, error } = await supabase
    .from('questions')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) {
    throw new Error(error.message);
  }
  if (!deleted || deleted.length === 0) {
    return c.json({ error: 'Soal tidak ditemukan.' }, 404);
  }
  return c.json({ ok: true });
});

// ==================== MEDIA & META ====================
app.get('/api/media/:filename', async (c) => {
  const filename = String(c.req.param('filename') || '');
  const match = filename.match(/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|mp3|wav|m4a|ogg|webm|pdf)$/);
  if (!match) {
    return c.text('Invalid media filename', 400);
  }

  const baseUrl = c.env.SUPABASE_URL.replace(/\/$/, '');
  const upstreamHeaders = new Headers({
    Authorization: `Bearer ${c.env.SUPABASE_SERVICE_ROLE_KEY}`,
    apikey: c.env.SUPABASE_SERVICE_ROLE_KEY,
  });
  const range = c.req.header('range');
  if (range) {
    upstreamHeaders.set('Range', range);
  }

  const upstream = await fetch(`${baseUrl}/storage/v1/object/exam-media/${filename}`, {
    headers: upstreamHeaders,
  });

  if (!upstream.ok && upstream.status !== 206) {
    return c.text('Media not found', 404);
  }

  const responseHeaders = new Headers();
  const contentType =
    upstream.headers.get('content-type') ||
    ALLOWED_MEDIA_EXT[match[1]] ||
    'application/octet-stream';
  responseHeaders.set('Content-Type', contentType);
  if (contentType === 'application/pdf') {
    responseHeaders.set('Content-Disposition', `inline; filename="${filename}"`);
  }
  responseHeaders.set('Accept-Ranges', 'bytes');
  responseHeaders.set('Cache-Control', 'public, max-age=86400');

  for (const headerName of ['content-length', 'content-range', 'etag']) {
    const val = upstream.headers.get(headerName);
    if (val) responseHeaders.set(headerName, val);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
});

app.get('/api/meta/sections', (c) => {
  return c.json(SECTION_LABELS);
});

app.all('*', (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<WorkerBindings>;
