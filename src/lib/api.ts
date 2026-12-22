import type {
  AuthUser,
  CommunityOverviewResponse,
  ExamAttempt,
  ExamStep,
  PendingMemberItem,
  PracticeQuestionItem,
  PublicQuestion,
  Question,
  StudentActivityEvent,
  StudentGamificationData,
  StudentSummary,
} from '../types/jft';

// Keep active Bearer session token strictly in JS/React memory (cross-origin iOS/Android safe)
let memoryToken: string | null = null;
let onKickedCallback: ((reason: string) => void) | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setOnKickedHandler(cb: ((reason: string) => void) | null): void {
  onKickedCallback = cb;
}

export function triggerKickedHandler(reason: string): void {
  onKickedCallback?.(reason);
}

export class ApiError extends Error {
  status: number;
  kicked?: boolean;
  notFoundLocally?: boolean;
  constructor(message: string, status: number, kicked?: boolean, notFoundLocally?: boolean) {
    super(message);
    this.status = status;
    this.kicked = kicked;
    this.notFoundLocally = notFoundLocally;
  }
}

async function fetchWithRetry(path: string, init: RequestInit): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const canRetry = method === 'GET';
  try {
    const res = await fetch(path, init);
    if (canRetry && (res.status === 502 || res.status === 503 || res.status === 504)) {
      await new Promise((r) => window.setTimeout(r, 400));
      return fetch(path, init);
    }
    return res;
  } catch (err) {
    if (canRetry) {
      await new Promise((r) => window.setTimeout(r, 400));
      return fetch(path, init);
    }
    throw err;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetchWithRetry(path, {
    ...options,
    cache: 'no-store',
    credentials: 'include',
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    if (data?.kicked && onKickedCallback) {
      onKickedCallback(data.error || 'Sesi Anda telah dihentikan oleh Anggi Sensei.');
    }
    const fallbackError =
      res.status === 429
        ? 'Kuota harian server Cloudflare (paket gratis 100.000 request/hari) sedang penuh dan akan reset otomatis pukul 07.00 WIB.'
        : 'Terjadi kesalahan jaringan atau server.';
    throw new ApiError(
      data?.error || fallbackError,
      res.status,
      Boolean(data?.kicked),
      Boolean(data?.notFoundLocally),
    );
  }

  if (!isJson || data === null) {
    throw new ApiError('Respons server tidak valid. Muat ulang halaman.', res.status);
  }

  return data as T;
}

export interface AuthStatusResponse {
  adminConfiguredViaEnv: boolean;
  adminClaimed: boolean;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface InProgressExamSummary {
  attemptId: string;
  stepNumber: number;
  answeredCount: number;
  totalQuestions: number;
  currentIndex: number;
  remainingSeconds: number;
  startedAt: string;
  updatedAt: string;
}

export interface StudentStepItem extends ExamStep {
  questionCount: number;
  unlocked: boolean;
  bestScore: number | null;
  latestScore: number | null;
  latestPassed: boolean | null;
  latestAttemptAt: string | null;
  attemptCount: number;
  passed: boolean;
  inProgress: InProgressExamSummary | null;
}

export interface StudentDashboardResponse {
  user: AuthUser;
  steps: StudentStepItem[];
  attempts: ExamAttempt[];
  activeExam: InProgressExamSummary | null;
  autoSubmittedAttempt: ExamAttempt | null;
  gamification?: StudentGamificationData;
}

export interface ExamStartResponse {
  step: ExamStep;
  attemptId: string;
  attemptNumber?: number;
  remainingSeconds: number;
  expiresAtMs: number;
  answers: Record<string, number>;
  flagged: string[];
  audioPlayCounts: Record<string, number>;
  currentIndex?: number;
  questions: PublicQuestion[];
}

export interface AdminOverviewResponse {
  students: StudentSummary[];
  steps: ExamStep[];
  questions: Question[];
  recentAttempts: ExamAttempt[];
  activityLog: StudentActivityEvent[];
}

export interface AdminLiveSyncResponse {
  students: StudentSummary[];
  activityLog: StudentActivityEvent[];
}

export const api = {
  getAuthStatus: () => request<AuthStatusResponse>('/api/auth/status'),
  getPendingMembers: () => request<{ members: PendingMemberItem[] }>('/api/auth/pending-members'),
  getMe: () => request<AuthResponse>('/api/auth/me'),
  loginStudent: (username: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  registerStudent: (
    username: string,
    fullName: string,
    password: string,
    memberId?: string,
  ) =>
    request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, fullName, password, memberId }),
    }),
  loginAdmin: (username: string, password: string) =>
    request<AuthResponse>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  claimAdmin: (username: string, password: string) =>
    request<AuthResponse>('/api/auth/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getStudentDashboard: async (): Promise<StudentDashboardResponse> => {
    const raw = await request<Partial<StudentDashboardResponse>>('/api/student/dashboard');
    if (!raw.user) {
      throw new ApiError('Data peserta tidak tersedia.', 500);
    }
    return {
      user: raw.user,
      steps: Array.isArray(raw.steps) ? raw.steps : [],
      attempts: Array.isArray(raw.attempts) ? raw.attempts : [],
      activeExam: raw.activeExam ?? null,
      autoSubmittedAttempt: raw.autoSubmittedAttempt ?? null,
      gamification: raw.gamification,
    };
  },
  getAttemptDetail: (attemptId: string) =>
    request<{ attempt: ExamAttempt }>(`/api/student/attempts/${encodeURIComponent(attemptId)}`),
  getWrongPractice: (stepNumber?: number) =>
    request<{ items: PracticeQuestionItem[]; totalWrongAvailable: number }>(
      stepNumber
        ? `/api/student/practice/wrong?stepNumber=${stepNumber}`
        : '/api/student/practice/wrong',
    ),
  getFlashcards: (stepNumber?: number) =>
    request<{ items: PracticeQuestionItem[]; maxUnlockedStep: number }>(
      stepNumber
        ? `/api/student/practice/flashcards?stepNumber=${stepNumber}`
        : '/api/student/practice/flashcards',
    ),
  startExam: (stepNumber: number, restart = false) =>
    request<ExamStartResponse>('/api/exam/start', {
      method: 'POST',
      body: JSON.stringify({ stepNumber, restart }),
    }),
  syncExam: (
    payload: {
      answers: Record<string, number>;
      flagged: string[];
      audioPlayCounts: Record<string, number>;
      currentIndex?: number;
    },
    options?: { keepalive?: boolean },
  ) =>
    request<{ expired: boolean; savedAt?: string; remainingSeconds?: number; attempt?: ExamAttempt }>(
      '/api/exam/sync',
      {
        method: 'POST',
        keepalive: Boolean(options?.keepalive),
        body: JSON.stringify(payload),
      },
    ),
  heartbeatExam: () =>
    request<{ active: boolean; expired?: boolean; remainingSeconds: number; attempt?: ExamAttempt }>(
      '/api/exam/heartbeat',
    ),
  submitExam: (answers: Record<string, number>, autoSubmitted = false) =>
    request<{ attempt: ExamAttempt; unlockedStep: number }>('/api/exam/submit', {
      method: 'POST',
      body: JSON.stringify({ answers, autoSubmitted }),
    }),

  // Admin endpoints
  getAdminOverview: async (): Promise<AdminOverviewResponse> => {
    const raw = await request<Partial<AdminOverviewResponse>>('/api/admin/overview');
    return {
      students: Array.isArray(raw.students) ? raw.students : [],
      steps: Array.isArray(raw.steps) ? raw.steps : [],
      questions: Array.isArray(raw.questions) ? raw.questions : [],
      recentAttempts: Array.isArray(raw.recentAttempts) ? raw.recentAttempts : [],
      activityLog: Array.isArray(raw.activityLog) ? raw.activityLog : [],
    };
  },
  getAdminLiveSync: async (): Promise<AdminLiveSyncResponse> => {
    const raw = await request<Partial<AdminLiveSyncResponse>>('/api/admin/live-sync');
    return {
      students: Array.isArray(raw.students) ? raw.students : [],
      activityLog: Array.isArray(raw.activityLog) ? raw.activityLog : [],
    };
  },
  createStudent: (payload: {
    username: string;
    fullName: string;
    password: string;
    unlockedStep?: number;
  }) =>
    request<{ ok: boolean }>('/api/admin/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resetStudentPassword: (username: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>(
      `/api/admin/students/${encodeURIComponent(username)}/reset-password`,
      {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      },
    ),
  kickStudent: (username: string) =>
    request<{ ok: boolean; message: string }>(
      `/api/admin/students/${encodeURIComponent(username)}/kick`,
      { method: 'POST' },
    ),
  updateStudentStep: (username: string, unlockedStep: number) =>
    request<{ ok: boolean; unlockedStep: number; message: string }>(
      `/api/admin/students/${encodeURIComponent(username)}/step`,
      {
        method: 'POST',
        body: JSON.stringify({ unlockedStep }),
      },
    ),
  updateStudentIrodoriAccess: (username: string, approved: boolean) =>
    request<{ ok: boolean; irodoriApproved: boolean; message: string }>(
      `/api/admin/students/${encodeURIComponent(username)}/irodori-access`,
      {
        method: 'POST',
        body: JSON.stringify({ approved }),
      },
    ),

  updateStudentManufactureAccess: (username: string, approved: boolean) =>
    request<{ ok: boolean; manufactureApproved: boolean; message: string }>(
      `/api/admin/students/${encodeURIComponent(username)}/manufacture-access`,
      {
        method: 'POST',
        body: JSON.stringify({ approved }),
      },
    ),

  updateStudentToJunbiAccess: (username: string, approved: boolean) =>
    request<{ ok: boolean; toJunbiApproved: boolean; message: string }>(
      `/api/admin/students/${encodeURIComponent(username)}/to-junbi-access`,
      {
        method: 'POST',
        body: JSON.stringify({ approved }),
      },
    ),

  submitManufactureScore: (payload: {
    category: string;
    bab: string;
    title: string;
    score: number;
    maxScore: number;
    kkm: number;
    wrongCount: number;
    durationSeconds?: number;
    submittedAt: string;
  }) =>
    request<{ ok: boolean; synced: boolean; error?: string }>(
      '/api/manufacture/submit-score',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  submitIrodoriScore: (payload: {
    category: string;
    unitId: string;
    title: string;
    score: number;
    maxScore: number;
    durationSeconds?: number;
    submittedAt: string;
  }) =>
    request<{ ok: boolean; passed: boolean; percentage: number }>(
      '/api/irodori/submit-score',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  updateProfile: (payload: { avatarUrl?: string | null; bio?: string }) =>
    request<{ ok: boolean; avatarUrl?: string; bio?: string }>(
      '/api/profile/update',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  getCommunityOverview: () =>
    request<CommunityOverviewResponse>('/api/community/overview'),

  getMenuLocks: () =>
    request<{
      locks: Record<string, boolean>;
      userAccess?: {
        irodoriApproved: boolean;
        manufactureApproved: boolean;
        toJunbiApproved: boolean;
      };
    }>('/api/menu-locks'),

  setMenuLock: (key: string, locked: boolean) =>
    request<{
      ok: boolean;
      key: string;
      locked: boolean;
      locks: Record<string, boolean>;
    }>('/api/admin/menu-locks', {
      method: 'POST',
      body: JSON.stringify({ key, locked }),
    }),
  deleteStudent: (username: string) =>
    request<{
      ok: boolean;
      deleted?: { username: string; memberId: string | null };
    }>(`/api/admin/students/${encodeURIComponent(username)}`, {
      method: 'DELETE',
    }),
  upsertStep: (payload: Partial<ExamStep>) =>
    request<{ ok: boolean; steps: ExamStep[] }>('/api/admin/steps', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  uploadMedia: (filename: string, dataBase64: string) =>
    request<{ url: string; mimeType: string; bytes: number }>('/api/admin/upload-media', {
      method: 'POST',
      body: JSON.stringify({ filename, dataBase64 }),
    }),
  createQuestion: (payload: Omit<Question, 'id'>) =>
    request<{ ok: boolean; question: Question }>('/api/admin/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateQuestion: (id: string, payload: Partial<Omit<Question, 'id'>>) =>
    request<{ ok: boolean; question: Question }>(`/api/admin/questions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  importQuestions: (payload: {
    stepNumber?: number;
    examMetadata?: Record<string, unknown>;
    questions: Record<string, unknown>[];
  }) =>
    request<{ ok: boolean; importedCount: number }>('/api/admin/questions/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteQuestion: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/questions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
