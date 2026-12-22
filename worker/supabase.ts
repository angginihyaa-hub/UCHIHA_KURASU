import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ActiveExamState,
  ExamAttempt,
  ExamStep,
  JftSection,
  PublicQuestion,
  Question,
  QuestionEvaluation,
  SectionScoreBreakdown,
  StudentActivityEvent,
  StudentActivityType,
  TrackAttemptRecord,
} from '../src/types/jft';

export interface WorkerBindings {
  ASSETS: Fetcher;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  SESSION_SECRET?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
}

export interface DbAdminRow {
  username: string;
  password_hash: string;
  claimed_at: string;
}

export interface DbStudentRow {
  username: string;
  full_name: string;
  password_hash: string;
  member_id: string | null;
  needs_setup: boolean;
  unlocked_step: number;
  kicked_flag: boolean;
  created_at: string;
  last_login_at: string | null;
  last_active_at: string | null;
  saved_drafts: Record<string, unknown> | null;
}

export const IRODORI_APPROVAL_DRAFT_KEY = '__irodori_approved';
export const MANUFACTURE_APPROVAL_DRAFT_KEY = '__manufacture_approved';
export const TO_JUNBI_LOCKED_DRAFT_KEY = '__to_junbi_locked';
export const AVATAR_DRAFT_KEY = '__avatar_url';
export const BIO_DRAFT_KEY = '__profile_bio';
export const TRACK_ATTEMPTS_DRAFT_KEY = '__track_attempts';

export function extractAvatarUrl(
  savedDrafts: Record<string, unknown> | null | undefined,
): string | undefined {
  if (!savedDrafts || typeof savedDrafts !== 'object') return undefined;
  const val = savedDrafts[AVATAR_DRAFT_KEY];
  return typeof val === 'string' && val.startsWith('data:image/') ? val : undefined;
}

export function extractProfileBio(
  savedDrafts: Record<string, unknown> | null | undefined,
): string | undefined {
  if (!savedDrafts || typeof savedDrafts !== 'object') return undefined;
  const val = savedDrafts[BIO_DRAFT_KEY];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : undefined;
}

export function extractTrackAttempts(
  savedDrafts: Record<string, unknown> | null | undefined,
): TrackAttemptRecord[] {
  if (!savedDrafts || typeof savedDrafts !== 'object') return [];
  const raw = savedDrafts[TRACK_ATTEMPTS_DRAFT_KEY];
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is TrackAttemptRecord =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as TrackAttemptRecord).track === 'string' &&
      typeof (item as TrackAttemptRecord).score === 'number' &&
      typeof (item as TrackAttemptRecord).maxScore === 'number',
  );
}

export function extractIrodoriApproved(
  savedDrafts: Record<string, unknown> | null | undefined,
): boolean {
  if (!savedDrafts || typeof savedDrafts !== 'object') return false;
  return savedDrafts[IRODORI_APPROVAL_DRAFT_KEY] === true;
}

export function extractManufactureApproved(
  savedDrafts: Record<string, unknown> | null | undefined,
): boolean {
  if (!savedDrafts || typeof savedDrafts !== 'object') return false;
  return savedDrafts[MANUFACTURE_APPROVAL_DRAFT_KEY] === true;
}

export function extractToJunbiApproved(
  savedDrafts: Record<string, unknown> | null | undefined,
): boolean {
  if (!savedDrafts || typeof savedDrafts !== 'object') return true;
  return savedDrafts[TO_JUNBI_LOCKED_DRAFT_KEY] !== true;
}

export interface DbSessionRow {
  sid: string;
  username: string;
  role: 'student' | 'admin';
  last_seen_at: string;
  expires_at: string;
  kicked: boolean;
  kick_reason: string | null;
}

export interface DbStepRow {
  step_number: number;
  title: string;
  subtitle: string;
  duration_minutes: number;
  passing_score: number;
  max_score: number;
}

export interface DbQuestionRow {
  id: string;
  step_number: number;
  section: JftSection;
  sort_order: number;
  points: number | null;
  prompt_jp: string;
  prompt_id: string;
  highlight_targets: string[] | null;
  options: string[];
  option_images: (string | null)[] | null;
  correct_index: number;
  explanation: string;
  option_explanations: string[] | null;
  wrong_reasons: Record<string, string> | null;
  image_url: string | null;
  image_caption: string | null;
  image_quality_mode: string | null;
  audio_url: string | null;
  audio_script_jp: string | null;
  audio_script_id: string | null;
  max_audio_plays: number | null;
}

export interface DbActiveExamRow {
  username: string;
  attempt_id: string;
  step_number: number;
  started_at: string;
  expires_at: string;
  answers: Record<string, number>;
  flagged: string[];
  audio_play_counts: Record<string, number>;
  current_index: number;
  updated_at: string;
}

export interface DbAttemptRow {
  id: string;
  username: string;
  full_name: string;
  step_number: number;
  step_title: string;
  started_at: string;
  submitted_at: string;
  duration_seconds_used: number;
  auto_submitted: boolean;
  score: number;
  max_score: number;
  passing_score: number;
  passed: boolean;
  correct_count: number;
  total_questions: number;
  section_breakdown: SectionScoreBreakdown[];
  evaluations: QuestionEvaluation[];
}

export interface DbActivityRow {
  id: string;
  type: StudentActivityType;
  username: string;
  full_name: string;
  timestamp: string;
  detail: string | null;
  step_number: number | null;
  score: number | null;
  passed: boolean | null;
}

export function getSupabase(env: WorkerBindings): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi pada Worker.');
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export const SUPABASE_PAGE_SIZE = 1000;

/**
 * Fetches all matching rows across PostgREST 1,000-row page boundaries.
 * Callers must pass a query builder with deterministic `.order(...)` clauses.
 */
export async function fetchAllRows<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  maxPages = 20,
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 0; page < maxPages; page += 1) {
    const from = page * SUPABASE_PAGE_SIZE;
    const to = from + SUPABASE_PAGE_SIZE - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) {
      throw new Error(error.message);
    }
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < SUPABASE_PAGE_SIZE) break;
  }
  return all;
}

export const OPEN_CRUCIAL_STEP_MIN = 25;
export const OPEN_CRUCIAL_STEP_MAX = 34;

/**
 * Crucial JFT-Basic packages (STEP 25–34) that every student may access directly
 * regardless of their sequential `unlocked_step` progress on Steps 1–24.
 */
export function isOpenCrucialStep(stepNumber: number): boolean {
  return stepNumber >= OPEN_CRUCIAL_STEP_MIN && stepNumber <= OPEN_CRUCIAL_STEP_MAX;
}

export function normalizeMemberName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toUpperCase();
}

export function mapStepRow(row: DbStepRow): ExamStep {
  return {
    stepNumber: row.step_number,
    title: row.title,
    subtitle: row.subtitle || '',
    durationMinutes: row.duration_minutes,
    passingScore: row.passing_score,
    maxScore: row.max_score,
  };
}

export function mapQuestionRow(row: DbQuestionRow): Question {
  return {
    id: row.id,
    stepNumber: row.step_number,
    section: row.section,
    points: row.points ?? undefined,
    promptJp: row.prompt_jp,
    promptId: row.prompt_id || '',
    highlightTargets: Array.isArray(row.highlight_targets) && row.highlight_targets.length > 0
      ? row.highlight_targets
      : undefined,
    options: row.options || [],
    optionImages: row.option_images ?? undefined,
    correctIndex: row.correct_index,
    explanation: row.explanation,
    optionExplanations: row.option_explanations ?? undefined,
    wrongReasons: row.wrong_reasons ?? undefined,
    imageUrl: row.image_url ?? undefined,
    imageCaption: row.image_caption ?? undefined,
    imageQualityMode: row.image_quality_mode ?? undefined,
    audioUrl: row.audio_url ?? undefined,
    audioScriptJp: row.audio_script_jp ?? undefined,
    audioScriptId: row.audio_script_id ?? undefined,
    maxAudioPlays: row.max_audio_plays ?? undefined,
  };
}

export function toPublicQuestion(q: Question): PublicQuestion {
  return {
    id: q.id,
    stepNumber: q.stepNumber,
    section: q.section,
    points: q.points,
    promptJp: q.promptJp,
    promptId: q.promptId,
    highlightTargets: q.highlightTargets,
    options: q.options,
    optionImages: q.optionImages,
    imageUrl: q.imageUrl,
    imageCaption: q.imageCaption,
    imageQualityMode: q.imageQualityMode,
    audioUrl: q.audioUrl,
    audioScriptJp: q.audioUrl === 'tts-demo' ? q.audioScriptJp : undefined,
    maxAudioPlays: q.maxAudioPlays,
  };
}

export function mapActiveExamRow(row: DbActiveExamRow): ActiveExamState {
  return {
    attemptId: row.attempt_id,
    stepNumber: row.step_number,
    startedAtMs: new Date(row.started_at).getTime(),
    expiresAtMs: new Date(row.expires_at).getTime(),
    answers: row.answers || {},
    flagged: row.flagged || [],
    audioPlayCounts: row.audio_play_counts || {},
    currentIndex: row.current_index ?? 0,
    updatedAtMs: row.updated_at ? new Date(row.updated_at).getTime() : new Date(row.started_at).getTime(),
  };
}

export function mapAttemptRow(row: DbAttemptRow): ExamAttempt {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    stepNumber: row.step_number,
    stepTitle: row.step_title,
    startedAt: row.started_at,
    submittedAt: row.submitted_at,
    durationSecondsUsed: row.duration_seconds_used,
    autoSubmitted: row.auto_submitted,
    score: row.score,
    maxScore: row.max_score,
    passingScore: row.passing_score,
    passed: row.passed,
    correctCount: row.correct_count,
    totalQuestions: row.total_questions,
    sectionBreakdown: row.section_breakdown || [],
    evaluations: row.evaluations || [],
  };
}

export function mapActivityRow(row: DbActivityRow): StudentActivityEvent {
  return {
    id: row.id,
    type: row.type,
    username: row.username,
    fullName: row.full_name,
    timestamp: row.timestamp,
    detail: row.detail ?? undefined,
    stepNumber: row.step_number ?? undefined,
    score: row.score ?? undefined,
    passed: row.passed ?? undefined,
  };
}

export async function appendActivityEvent(
  supabase: SupabaseClient,
  input: {
    type: StudentActivityType;
    username: string;
    fullName: string;
    detail?: string;
    stepNumber?: number;
    score?: number;
    passed?: boolean;
  },
): Promise<void> {
  await supabase.from('activity_logs').insert({
    id: crypto.randomUUID(),
    type: input.type,
    username: input.username,
    full_name: input.fullName,
    timestamp: new Date().toISOString(),
    detail: input.detail ?? null,
    step_number: input.stepNumber ?? null,
    score: input.score ?? null,
    passed: input.passed ?? null,
  });
}
