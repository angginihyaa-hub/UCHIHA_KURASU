export type JftSection =
  | 'MOJI_GOI'
  | 'KAIWA_HYOGEN'
  | 'CHOKAI'
  | 'DOKKAI';

export const SECTION_LABELS: Record<JftSection, { jp: string; id: string; short: string }> = {
  MOJI_GOI: { jp: '文字と語彙', id: 'Aksara & Kosakata', short: 'Moji & Goi' },
  KAIWA_HYOGEN: { jp: '会話と表現', id: 'Percakapan & Ekspresi', short: 'Kaiwa' },
  CHOKAI: { jp: '聴解', id: 'Mendengarkan (Audio)', short: 'Chōkai' },
  DOKKAI: { jp: '読解', id: 'Pemahaman Bacaan', short: 'Dokkai' },
};

export interface Question {
  id: string;
  stepNumber: number;
  section: JftSection;
  points?: number;
  promptJp: string;
  promptId?: string;
  highlightTargets?: string[];
  options: string[];
  optionImages?: (string | null)[];
  correctIndex: number;
  explanation: string;
  optionExplanations?: string[];
  wrongReasons?: Record<string, string>;
  imageUrl?: string;
  imageCaption?: string;
  imageQualityMode?: string;
  audioUrl?: string;
  audioScriptJp?: string;
  audioScriptId?: string;
  maxAudioPlays?: number;
}

export interface PublicQuestion {
  id: string;
  stepNumber: number;
  section: JftSection;
  points?: number;
  promptJp: string;
  promptId?: string;
  highlightTargets?: string[];
  options: string[];
  optionImages?: (string | null)[];
  imageUrl?: string;
  imageCaption?: string;
  imageQualityMode?: string;
  audioUrl?: string;
  audioScriptJp?: string;
  maxAudioPlays?: number;
}

export interface ExamStep {
  stepNumber: number;
  title: string;
  subtitle: string;
  durationMinutes: number;
  passingScore: number;
  maxScore: number;
}

export interface QuestionEvaluation {
  questionId: string;
  questionNumber: number;
  section: JftSection;
  promptJp: string;
  promptId?: string;
  highlightTargets?: string[];
  options: string[];
  optionImages?: (string | null)[];
  selectedIndex: number | null;
  selectedKey?: string | null;
  correctIndex: number;
  correctKey?: string;
  isCorrect: boolean;
  explanation: string;
  specificWrongReason?: string;
  wrongReasons?: Record<string, string>;
  imageUrl?: string;
  audioUrl?: string;
  audioScriptJp?: string;
}

export interface SectionScoreBreakdown {
  section: JftSection;
  correct: number;
  total: number;
  earnedPoints: number;
  maxPoints: number;
}

export interface ExamAttempt {
  id: string;
  username: string;
  fullName: string;
  stepNumber: number;
  stepTitle: string;
  startedAt: string;
  submittedAt: string;
  durationSecondsUsed: number;
  autoSubmitted: boolean;
  score: number;
  maxScore: number;
  passingScore: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  sectionBreakdown: SectionScoreBreakdown[];
  evaluations: QuestionEvaluation[];
}

export interface ActiveExamState {
  attemptId: string;
  stepNumber: number;
  startedAtMs: number;
  expiresAtMs: number;
  answers: Record<string, number>;
  flagged: string[];
  audioPlayCounts: Record<string, number>;
  currentIndex?: number;
  updatedAtMs?: number;
}

export type StudentPresenceStatus = 'IN_EXAM' | 'ONLINE' | 'OFFLINE' | 'KICKED' | 'PENDING_SETUP';

export interface PendingMemberItem {
  memberId: string;
  fullName: string;
}

export type StudentActivityType =
  | 'REGISTERED'
  | 'LOGGED_IN'
  | 'LOGGED_OUT'
  | 'EXAM_STARTED'
  | 'EXAM_SUBMITTED'
  | 'KICKED'
  | 'CREATED_BY_ADMIN';

export interface StudentActivityEvent {
  id: string;
  type: StudentActivityType;
  username: string;
  fullName: string;
  timestamp: string;
  detail?: string;
  stepNumber?: number;
  score?: number;
  passed?: boolean;
}

export interface StudentSummary {
  username: string;
  fullName: string;
  memberId?: string;
  needsSetup?: boolean;
  unlockedStep: number;
  irodoriApproved?: boolean;
  manufactureApproved?: boolean;
  toJunbiApproved?: boolean;
  avatarUrl?: string;
  bio?: string;
  status: StudentPresenceStatus;
  activeStep: number | null;
  activeAnsweredCount: number;
  activeTotalQuestions: number;
  lastScore: number | null;
  lastPassed: boolean | null;
  lastAttemptAt: string | null;
  totalAttempts: number;
  createdAt: string;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
  firebaseUid?: string;
  cloudEmail?: string;
}

export interface AuthUser {
  username: string;
  fullName: string;
  role: 'student' | 'admin';
  unlockedStep: number;
  irodoriApproved?: boolean;
  manufactureApproved?: boolean;
  toJunbiApproved?: boolean;
  avatarUrl?: string;
  bio?: string;
  firebaseUid?: string;
  cloudEmail?: string;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  fullName: string;
  unlockedStep: number;
  passedStepsCount: number;
  bestScoreOverall: number;
  averageScore: number;
  totalAttempts: number;
  isCurrentUser?: boolean;
}

export interface StepLeaderboardEntry {
  rank: number;
  username: string;
  fullName: string;
  score: number;
  maxScore: number;
  durationSecondsUsed: number;
  submittedAt: string;
  isCurrentUser?: boolean;
}

export interface StudentBadge {
  id: string;
  title: string;
  description: string;
  icon: 'flame' | 'award' | 'zap' | 'book' | 'headphones' | 'message' | 'file' | 'crown' | 'star';
  earned: boolean;
  earnedDetail?: string;
  tier: 'bronze' | 'silver' | 'gold';
}

export interface SectionRadarItem {
  section: JftSection;
  labelId: string;
  labelJp: string;
  shortLabel: string;
  correctCount: number;
  totalCount: number;
  accuracyPercent: number;
}

export interface StudentGamificationData {
  currentStreakDays: number;
  bestStreakDays: number;
  activeToday: boolean;
  badges: StudentBadge[];
  sectionRadar: SectionRadarItem[];
  strongestSection: SectionRadarItem | null;
  weakestSection: SectionRadarItem | null;
  recommendationText: string;
  classLeaderboard: LeaderboardEntry[];
  currentUserRank: number | null;
  totalActiveClassMembers: number;
  stepLeaderboards: Record<number, StepLeaderboardEntry[]>;
}

export interface PracticeQuestionItem {
  id: string;
  stepNumber: number;
  section: JftSection;
  promptJp: string;
  promptId: string;
  highlightTargets?: string[];
  options: string[];
  optionImages?: string[];
  correctIndex: number;
  explanation: string;
  wrongReasons?: Record<string, string>;
  imageUrl?: string;
  audioUrl?: string;
  audioScriptJp?: string;
  lastSelectedIndex?: number | null;
}

export type LearningTrackId = 'irodori' | 'to-junbi' | 'manufacture';

export interface TrackAttemptRecord {
  id: string;
  username: string;
  fullName: string;
  track: LearningTrackId;
  category: string;
  unitId: string;
  title: string;
  score: number;
  maxScore: number;
  percentage: number;
  kkm: number;
  passed: boolean;
  durationSeconds: number;
  submittedAt: string;
}

export interface TrackStatsSummary {
  track: LearningTrackId;
  totalAttempts: number;
  passedCount: number;
  uniqueUnitsPassed: number;
  avgPercentage: number;
  bestPercentage: number;
  worstPercentage: number;
  latestPercentage: number | null;
  prevPercentage: number | null;
  trendDelta: number;
  totalScorePoints: number;
  history: TrackAttemptRecord[];
}

export interface MemberCommunityProfile {
  username: string;
  fullName: string;
  role: 'student' | 'admin';
  avatarUrl?: string;
  bio?: string;
  unlockedStep: number;
  online: boolean;
  joinedAt: string;
  lastActiveAt: string | null;
  tracks: {
    irodori: TrackStatsSummary;
    toJunbi: TrackStatsSummary;
    manufacture: TrackStatsSummary;
  };
}

export interface TrackLeaderboardItem {
  rank: number;
  username: string;
  fullName: string;
  avatarUrl?: string;
  bio?: string;
  track: LearningTrackId;
  uniqueUnitsPassed: number;
  passedCount: number;
  totalAttempts: number;
  avgPercentage: number;
  bestPercentage: number;
  latestPercentage: number | null;
  trendDelta: number;
  totalScorePoints: number;
  lastActiveAt: string | null;
  isCurrentUser?: boolean;
}

export interface CommunityOverviewResponse {
  currentUserProfile: {
    username: string;
    fullName: string;
    role: 'student' | 'admin';
    avatarUrl?: string;
    bio?: string;
  };
  members: MemberCommunityProfile[];
  leaderboards: {
    irodori: TrackLeaderboardItem[];
    toJunbi: TrackLeaderboardItem[];
    manufacture: TrackLeaderboardItem[];
  };
  recentTrackFeed: TrackAttemptRecord[];
}
