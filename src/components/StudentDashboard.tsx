import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  Bookmark,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  Flame,
  GraduationCap,
  Headphones,
  Home,
  Lock,
  LogOut,
  MessageCircle,
  MonitorCheck,
  Moon,
  Play,
  RotateCcw,
  Search,
  Share2,
  Star,
  Sun,
  Target,
  Trophy,
  Unlock,
  User,
  Zap,
} from 'lucide-react';
import type { StudentDashboardResponse } from '../lib/api';
import { downloadCertificatePng, shareCertificateCard } from '../lib/certificate';
import { buildWhatsappUrl, formatDurationIndo } from '../lib/whatsapp';
import type { ExamAttempt, StudentBadge } from '../types/jft';
import {
  IRODORI_A1_STORAGE_KEY,
  loadIrodoriA1Chapters,
  type IrodoriChapter,
} from '../data/irodoriA1Curriculum';
import { useAppTheme } from '../utils/theme';
import { DojoLogoCrest } from './DojoBrand';
import { IrodoriA1ClassCard, IrodoriA1Menu } from './irodori/IrodoriA1Menu';
import { PracticeHubView } from './PracticeHubView';
import { RangkumanBunpou } from './RangkumanBunpou';
import { StudentInsightsPanel } from './StudentInsightsPanel';

interface StudentDashboardProps {
  data: StudentDashboardResponse;
  startingStep: number | null;
  error: string | null;
  onStartStep: (stepNumber: number) => void;
  onRestartStep: (stepNumber: number) => void;
  onViewAttempt: (attempt: ExamAttempt) => void;
  onLogout: () => void;
}

const BUNPOU_MASTERED_KEY = 'to_uchiha_bunpou_mastered_v1';
const BUNPOU_BOOKMARKS_KEY = 'to_uchiha_bunpou_bookmarks_v1';
const BUNPOU_TOTAL_PATTERNS = 64;
const WEEKLY_TARGET_ATTEMPTS = 5;

function readLocalCount(key: string): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is number => typeof v === 'number' && Number.isInteger(v)).length
      : 0;
  } catch {
    return 0;
  }
}

function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function BadgeIcon({ icon }: { icon: StudentBadge['icon'] }) {
  switch (icon) {
    case 'flame':
      return <Flame className="w-5 h-5" />;
    case 'zap':
      return <Zap className="w-5 h-5" />;
    case 'book':
      return <BookOpen className="w-5 h-5" />;
    case 'headphones':
      return <Headphones className="w-5 h-5" />;
    case 'message':
      return <MessageCircle className="w-5 h-5" />;
    case 'crown':
      return <Crown className="w-5 h-5" />;
    case 'star':
      return <Star className="w-5 h-5" />;
    default:
      return <Award className="w-5 h-5" />;
  }
}

type DashboardTab = 'overview' | 'irodori' | 'leaderboard' | 'badges' | 'practice' | 'bunpou';
type StepFilterMode = 'all' | 'open' | 'crucial' | 'passed' | 'locked';

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  data,
  startingStep,
  error,
  onStartStep,
  onRestartStep,
  onViewAttempt,
  onLogout,
}) => {
  const { user, activeExam, gamification } = data;
  const steps = Array.isArray(data.steps) ? data.steps : [];
  const attempts = Array.isArray(data.attempts) ? data.attempts : [];

  const [confirmRestartStep, setConfirmRestartStep] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [practiceInitMode, setPracticeInitMode] = useState<'wrong' | 'flashcards'>('wrong');
  const [practiceInitStep, setPracticeInitStep] = useState<number | undefined>(undefined);
  const [leaderboardStep, setLeaderboardStep] = useState<number>(() => Math.max(1, user.unlockedStep));
  const [certBusyId, setCertBusyId] = useState<string | null>(null);
  const [stepFilter, setStepFilter] = useState<StepFilterMode>('all');
  const [stepSearch, setStepSearch] = useState('');
  const { isDark, toggleTheme } = useAppTheme();

  const [bunpouStats, setBunpouStats] = useState<{ mastered: number; bookmarks: number }>(() => ({
    mastered: typeof window !== 'undefined' ? readLocalCount(BUNPOU_MASTERED_KEY) : 0,
    bookmarks: typeof window !== 'undefined' ? readLocalCount(BUNPOU_BOOKMARKS_KEY) : 0,
  }));
  const [irodoriChapters, setIrodoriChapters] = useState<IrodoriChapter[]>(() =>
    loadIrodoriA1Chapters(),
  );

  // Refresh Bunpou & Irodori progress whenever returning to Home or storage changes
  useEffect(() => {
    const syncLocal = () => {
      setBunpouStats({
        mastered: readLocalCount(BUNPOU_MASTERED_KEY),
        bookmarks: readLocalCount(BUNPOU_BOOKMARKS_KEY),
      });
      setIrodoriChapters(loadIrodoriA1Chapters());
    };
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === BUNPOU_MASTERED_KEY ||
        e.key === BUNPOU_BOOKMARKS_KEY ||
        e.key === IRODORI_A1_STORAGE_KEY
      ) {
        syncLocal();
      }
    };
    syncLocal();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [activeTab]);

  const earnedBadgesCount = useMemo(
    () => (gamification ? gamification.badges.filter((b) => b.earned).length : 0),
    [gamification],
  );
  const totalBadgesCount = gamification ? gamification.badges.length : 10;

  const passedCertificates = useMemo(() => {
    const bestByStep = new Map<number, ExamAttempt>();
    for (const a of attempts) {
      if (!a.passed) continue;
      const cur = bestByStep.get(a.stepNumber);
      if (!cur || a.score > cur.score) bestByStep.set(a.stepNumber, a);
    }
    return Array.from(bestByStep.values()).sort((a, b) => b.stepNumber - a.stepNumber);
  }, [attempts]);

  const openPracticeTab = (mode: 'wrong' | 'flashcards', stepNumber?: number) => {
    setPracticeInitMode(mode);
    setPracticeInitStep(stepNumber);
    setActiveTab('practice');
  };

  const scrollToStepsSection = () => {
    if (activeTab !== 'overview') {
      setActiveTab('overview');
      setTimeout(() => {
        document.getElementById('steps-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return;
    }
    document.getElementById('steps-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const inProgressSteps = useMemo(() => steps.filter((s) => Boolean(s.inProgress)), [steps]);

  const passedStepsCount = useMemo(() => steps.filter((s) => s.passed).length, [steps]);
  const crucialStepsCount = useMemo(
    () => steps.filter((s) => s.stepNumber >= 25 && s.stepNumber <= 34).length,
    [steps],
  );
  const openReadyCount = useMemo(
    () => steps.filter((s) => s.unlocked && !s.passed && s.questionCount > 0).length,
    [steps],
  );

  // Pick the primary active step for the Bento Hero CTA
  const heroTargetStep = useMemo(() => {
    if (activeExam) {
      return steps.find((s) => s.stepNumber === activeExam.stepNumber) || null;
    }
    const nextToPass = steps.find(
      (s) => s.unlocked && !s.passed && s.questionCount > 0 && s.stepNumber <= 24,
    );
    if (nextToPass) return nextToPass;
    const nextOpenAny = steps.find((s) => s.unlocked && !s.passed && s.questionCount > 0);
    if (nextOpenAny) return nextOpenAny;
    return steps.find((s) => s.unlocked && s.questionCount > 0) || steps[0] || null;
  }, [activeExam, steps]);

  const heroTargetScorePct = useMemo(() => {
    if (activeExam && activeExam.totalQuestions > 0) {
      return Math.min(100, Math.round((activeExam.answeredCount / activeExam.totalQuestions) * 100));
    }
    return steps.length > 0 ? Math.min(100, Math.round((passedStepsCount / steps.length) * 100)) : 0;
  }, [activeExam, passedStepsCount, steps.length]);

  const weeklySummary = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const recent = attempts.filter((a) => {
      const ts = new Date(a.submittedAt).getTime();
      return Number.isFinite(ts) && now - ts <= sevenDaysMs;
    });
    const avgScore =
      attempts.length > 0
        ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)
        : 0;
    const weeklyCount = recent.length;
    const ringPct = Math.min(100, Math.round((weeklyCount / WEEKLY_TARGET_ATTEMPTS) * 100));
    return { weeklyCount, avgScore, ringPct };
  }, [attempts]);

  const filteredSteps = useMemo(() => {
    const q = stepSearch.trim().toLowerCase();
    return steps.filter((step) => {
      const isCrucial = step.stepNumber >= 25 && step.stepNumber <= 34;
      if (stepFilter === 'open' && (!step.unlocked || step.passed)) return false;
      if (stepFilter === 'crucial' && !isCrucial) return false;
      if (stepFilter === 'passed' && !step.passed) return false;
      if (stepFilter === 'locked' && step.unlocked) return false;
      if (q) {
        const hay = `step ${step.stepNumber} ${step.title} ${step.subtitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [steps, stepFilter, stepSearch]);

  const attemptOrdinalById = useMemo(() => {
    const map: Record<string, number> = {};
    const countsByStep: Record<number, number> = {};
    for (let i = attempts.length - 1; i >= 0; i -= 1) {
      const a = attempts[i];
      countsByStep[a.stepNumber] = (countsByStep[a.stepNumber] || 0) + 1;
      map[a.id] = countsByStep[a.stepNumber];
    }
    return map;
  }, [attempts]);

  const unlockedStepSet = useMemo(
    () => new Set(steps.filter((s) => s.unlocked && s.questionCount > 0).map((s) => s.stepNumber)),
    [steps],
  );

  const overallCompletionPct =
    steps.length > 0 ? Math.min(100, Math.round((passedStepsCount / steps.length) * 100)) : 0;

  const firstName = user.fullName.trim().split(/\s+/)[0] || user.fullName;
  const streakDays = gamification ? gamification.currentStreakDays : 0;

  // Weekly progress ring geometry (SVG r=18, C=113.1)
  const ringCircumference = 2 * Math.PI * 18;
  const ringOffset = ringCircumference * (1 - weeklySummary.ringPct / 100);

  return (
    <div className="bento-shell flex flex-col pb-24 md:pb-10">
      {/* Clean Top Greeting & Status Header */}
      <header className="sticky top-0 z-30 bento-header">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: User Avatar + Konnichiwa Greeting */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="w-10 h-10 rounded-full bg-[#1E2238] dark:bg-[#6366F1] text-white font-bold text-xs flex items-center justify-center shadow-sm">
                {getInitials(user.fullName)}
              </div>
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#10B981] border-2 border-[#FAFAF9] dark:border-[#0B0D13]"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0 leading-tight">
              <p className="text-[11px] font-medium text-[#64748B] dark:text-zinc-400">Konnichiwa,</p>
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white truncate">
                  {firstName}!
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F5F5F4] dark:bg-white/10 border border-[#E5E5E2] dark:border-white/12 text-[10px] font-bold text-[#1E2238] dark:text-zinc-200 font-mono-tabular">
                  Step {user.unlockedStep}
                </span>
              </div>
            </div>
          </div>

          {/* Center-Right Status Pills + Theme Switch + Logout */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Streak Pill */}
            <button
              type="button"
              onClick={() => setActiveTab('badges')}
              title="Lihat Streak & Lencana"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFF7ED] dark:bg-amber-500/15 border border-[#FED7AA] dark:border-amber-400/30 text-xs font-bold text-[#C2410C] dark:text-amber-300 hover:bg-[#FFEDD5] dark:hover:bg-amber-500/25 transition-colors font-mono-tabular"
            >
              <Flame className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
              <span>{streakDays} Hari</span>
            </button>

            {/* Japan Dojo Badge */}
            <span
              className="hidden sm:inline-flex w-8 h-8 rounded-full bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 items-center justify-center shadow-2xs"
              title="TO UCHIHA · JFT-Basic A2"
            >
              <DojoLogoCrest className="w-5 h-5" />
            </span>

            {/* Global Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
              title={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
              className="min-h-[36px] px-2.5 sm:px-3 rounded-full bg-white dark:bg-[#1A1F2E] hover:bg-[#F5F5F4] dark:hover:bg-white/10 border border-[#E5E5E2] dark:border-white/12 text-xs font-semibold text-[#1E2238] dark:text-amber-300 inline-flex items-center gap-1.5 transition-colors"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5 text-[#64748B]" />}
              <span className="hidden lg:inline text-[#1E2238] dark:text-zinc-200">
                {isDark ? 'Mode Terang' : 'Mode Gelap'}
              </span>
            </button>

            {/* Quick Notification / Active Step Indicator */}
            <button
              type="button"
              onClick={scrollToStepsSection}
              aria-label="Lihat daftar Step Simulasi"
              className="relative w-9 h-9 rounded-full bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 hover:border-[#D4D4CE] flex items-center justify-center transition-colors"
            >
              <Bell className="w-4 h-4" />
              {(activeExam || openReadyCount > 0) && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF4F38]" />
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-full bg-white dark:bg-[#1A1F2E] hover:bg-[#F5F5F4] dark:hover:bg-white/10 border border-[#E5E5E2] dark:border-white/12 text-xs font-semibold text-[#1E2238] dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 text-[#64748B] dark:text-zinc-400" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6 animate-fade-up">
        {/* Desktop Navigation Strip (preserves full SPA switching cleanly) */}
        <nav
          aria-label="Menu navigasi siswa"
          className="hidden md:flex items-center justify-between gap-2 p-1.5 rounded-[20px] bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/10 shadow-2xs"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'overview', label: 'Home & Simulasi', icon: Home },
                { id: 'irodori', label: 'いろどり入門', icon: GraduationCap },
                { id: 'bunpou', label: 'Rangkuman Bunpou', icon: BookMarked },
                { id: 'practice', label: 'Kosakata & Kanji', icon: Zap },
                { id: 'leaderboard', label: 'Papan Peringkat', icon: Trophy },
                { id: 'badges', label: `Profil & Lencana (${earnedBadgesCount})`, icon: Award },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`min-h-[40px] px-4 py-2 rounded-[14px] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1E2238] dark:bg-[#6366F1] text-white shadow-sm'
                      : 'text-[#64748B] dark:text-zinc-400 hover:text-[#1E2238] dark:hover:text-white hover:bg-[#F5F5F4] dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="px-3 text-xs font-mono-tabular text-[#64748B] dark:text-zinc-400 whitespace-nowrap shrink-0">
            <span className="font-bold text-[#1E2238] dark:text-white">{passedStepsCount}</span>/{steps.length || 34} Lulus
          </div>
        </nav>

        {error && (
          <div className="p-4 rounded-[20px] bg-[#FEF2F2] dark:bg-red-950/60 border border-[#FECACA] dark:border-red-500/40 text-sm text-[#991B1B] dark:text-red-200 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[#FF4F38] shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {activeTab === 'overview' && (
          <>
            {/* BENTO GRID HOME SECTION */}
            <section aria-label="Ringkasan Belajar Bento Grid" className="space-y-4">
              {/* 1. Hero Progress Card + Single #FF4F38 CTA */}
              <div className="bento-card p-5 sm:p-6 md:p-7">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="space-y-3 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#6366F1] dark:text-indigo-300 text-[11px] font-bold font-mono-tabular uppercase tracking-wide">
                        IRODORI / JFT-BASIC A2
                      </span>
                      <span className="text-xs font-medium text-[#64748B] dark:text-zinc-400">
                        Pengajar: Anggi Sensei
                      </span>
                    </div>

                    <div>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                        {activeExam
                          ? `Sedang Berjalan: Step ${activeExam.stepNumber}`
                          : heroTargetStep
                            ? `Step ${String(heroTargetStep.stepNumber).padStart(2, '0')}: ${heroTargetStep.title}`
                            : 'Kehidupan di Jepang'}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400 mt-1">
                        {activeExam
                          ? `Terjawab ${activeExam.answeredCount} dari ${activeExam.totalQuestions} soal · Sisa waktu ${formatMmSs(activeExam.remainingSeconds)}`
                          : heroTargetStep
                            ? heroTargetStep.subtitle
                            : 'Setiap simulasi berdurasi 60 menit dengan skala maksimal 250 (KKM 220).'}
                      </p>
                    </div>

                    {/* Progress Row + Bar */}
                    <div className="space-y-2 max-w-xl pt-0.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-bold text-[#1E2238] dark:text-white font-mono-tabular">
                          {activeExam
                            ? `${heroTargetScorePct}% Soal Terjawab`
                            : `${overallCompletionPct}% Selesai`}
                        </span>
                        <span className="text-xs font-semibold text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                          {passedStepsCount}/{steps.length || 34} Step Lulus
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#F1F1EE] dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1E2238] dark:bg-[#6366F1] transition-all duration-500"
                          style={{
                            width: `${Math.max(
                              heroTargetScorePct,
                              activeExam || passedStepsCount > 0 ? 6 : 3,
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Single Primary #FF4F38 CTA */}
                  <div className="shrink-0 flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2">
                    <button
                      type="button"
                      disabled={startingStep !== null || (!heroTargetStep && !activeExam)}
                      onClick={() => {
                        if (activeExam) {
                          onStartStep(activeExam.stepNumber);
                        } else if (heroTargetStep) {
                          onStartStep(heroTargetStep.stepNumber);
                        } else {
                          scrollToStepsSection();
                        }
                      }}
                      className="bento-cta min-h-[48px] px-6 py-3 rounded-[14px] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>
                        {startingStep !== null
                          ? 'Memuat Simulasi...'
                          : activeExam
                            ? 'Lanjutkan Belajar'
                            : heroTargetStep
                              ? 'Lanjutkan Belajar'
                              : 'Pilih Step'}
                      </span>
                    </button>
                    {activeExam && (
                      <button
                        type="button"
                        onClick={() => setConfirmRestartStep(activeExam.stepNumber)}
                        className="text-xs font-semibold text-[#64748B] dark:text-zinc-400 hover:text-[#1E2238] dark:hover:text-white px-2 py-1 transition-colors text-center"
                      >
                        Ulangi dari Soal #1
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. 2x2 Bento Feature Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {/* Card A: RANGKUMAN BUNPOU (with localStorage progress & bookmarks) */}
                <button
                  type="button"
                  onClick={() => setActiveTab('bunpou')}
                  className="bento-card-interactive p-4 sm:p-5 text-left flex flex-col justify-between gap-3.5 min-h-[172px]"
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] dark:bg-[#6366F1]/20 border border-[#E0E7FF] dark:border-[#6366F1]/30 text-[#6366F1] dark:text-indigo-300 flex items-center justify-center shrink-0">
                      <BookMarked className="w-5 h-5" />
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300 text-[11px] font-bold font-mono-tabular">
                      <Bookmark className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                      {bunpouStats.bookmarks}
                    </span>
                  </div>

                  <div className="space-y-1.5 w-full">
                    <div className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#1E2238] dark:text-white">
                      RANGKUMAN BUNPOU
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#6366F1] dark:text-indigo-300 text-[11px] font-bold font-mono-tabular">
                      <span>{bunpouStats.mastered}/{BUNPOU_TOTAL_PATTERNS} Pola</span>
                    </div>
                    <p className="font-jp text-xs text-[#64748B] dark:text-zinc-400 truncate pt-0.5">
                      〜たばかり · 〜てあります
                    </p>
                  </div>
                </button>

                {/* Card B: TO UCHIHA (#1E2238 dark navy surface) */}
                <div
                  onClick={scrollToStepsSection}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      scrollToStepsSection();
                    }
                  }}
                  className="bento-card-navy p-4 sm:p-5 text-left flex flex-col justify-between gap-3.5 min-h-[172px] cursor-pointer hover:brightness-105 transition-all relative overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 text-[#FF4F38] flex items-center justify-center shrink-0">
                      <MonitorCheck className="w-5 h-5" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold font-mono-tabular text-white/85">
                      {steps.length || 34} Step
                    </span>
                  </div>

                  <div className="space-y-2 w-full">
                    <div>
                      <div className="text-xs sm:text-sm font-extrabold text-white leading-tight">
                        TO UCHIHA
                      </div>
                      <p className="text-[11px] text-white/70 mt-0.5">
                        Simulasi CBT · 60 Menit
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FF4F38] text-white text-[11px] font-bold">
                      <span>Simulasi CBT</span>
                      <ArrowRight className="w-3 h-3" />
                    </div>
                  </div>
                </div>

                {/* Card C: Kosakata & Kanji */}
                <button
                  type="button"
                  onClick={() => openPracticeTab('flashcards')}
                  className="bento-card-interactive p-4 sm:p-5 text-left flex flex-col justify-between gap-3.5 min-h-[172px]"
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/20 border border-[#D1FAE5] dark:border-emerald-400/30 text-[#10B981] dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Zap className="w-5 h-5" />
                    </div>
                    <span className="w-7 h-7 rounded-lg bg-[#F5F5F4] dark:bg-white/10 border border-[#E5E5E2] dark:border-white/12 font-jp text-xs font-bold text-[#1E2238] dark:text-zinc-200 flex items-center justify-center">
                      文
                    </span>
                  </div>

                  <div className="space-y-1.5 w-full">
                    <div className="text-xs sm:text-sm font-extrabold text-[#1E2238] dark:text-white leading-snug">
                      Kosakata &amp; Kanji
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-zinc-400 line-clamp-1">
                      Flashcard &amp; Ulang Soal Salah
                    </p>
                    <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#10B981] dark:text-emerald-300 font-mono-tabular">
                      <span>+Mode Kilat 5m</span>
                    </div>
                  </div>
                </button>

                {/* Card D: Target Mingguan & Skor */}
                <button
                  type="button"
                  onClick={() => setActiveTab('leaderboard')}
                  className="bento-card-interactive p-4 sm:p-5 text-left flex flex-col justify-between gap-3.5 min-h-[172px]"
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="w-10 h-10 rounded-xl bg-[#FFF1F2] dark:bg-red-500/20 border border-[#FFE4E6] dark:border-red-400/30 text-[#FF4F38] dark:text-red-300 flex items-center justify-center shrink-0">
                      <Target className="w-5 h-5" />
                    </div>
                    {/* SVG Progress Ring */}
                    <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
                      <svg className="w-11 h-11 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                        <circle
                          cx="22"
                          cy="22"
                          r="18"
                          fill="none"
                          stroke={isDark ? 'rgba(255,255,255,0.12)' : '#F1F1EE'}
                          strokeWidth="4"
                        />
                        <circle
                          cx="22"
                          cy="22"
                          r="18"
                          fill="none"
                          stroke="#FF4F38"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                        />
                      </svg>
                      <span className="absolute text-[10px] font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
                        {weeklySummary.weeklyCount}/{WEEKLY_TARGET_ATTEMPTS}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 w-full">
                    <div className="text-xs sm:text-sm font-extrabold text-[#1E2238] dark:text-white leading-snug">
                      Target Mingguan
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                      <span>Avg {weeklySummary.avgScore}/250</span>
                      <span>
                        {gamification?.currentUserRank ? `#${gamification.currentUserRank}` : 'Rank —'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#F1F1EE] dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#FF4F38] transition-all duration-500"
                        style={{ width: `${Math.max(weeklySummary.ringPct, 8)}%` }}
                      />
                    </div>
                  </div>
                </button>
              </div>

              {/* 3. Featured Class Card: いろどり入門の授業 */}
              <IrodoriA1ClassCard
                chapters={irodoriChapters}
                onOpenCurriculum={() => {
                  setActiveTab('irodori');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </section>

            {/* Quick Action Strip for Wrong Questions & Class Leaderboard */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => openPracticeTab('wrong')}
                className="bento-card-interactive px-4 py-3.5 text-left flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF1F2] dark:bg-red-500/20 text-[#FF4F38] dark:text-red-300 flex items-center justify-center shrink-0">
                    <RotateCcw className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#1E2238] dark:text-white truncate">
                      Latihan Soal yang Pernah Salah
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-zinc-400 truncate">
                      Fokus perbaiki poin lemah tanpa timer 60 menit
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#FF4F38] dark:text-red-300 shrink-0">Buka →</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('leaderboard')}
                className="bento-card-interactive px-4 py-3.5 text-left flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#FEF3C7] dark:bg-amber-500/20 text-[#F59E0B] dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#1E2238] dark:text-white truncate">
                      Papan Peringkat Kelas
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-zinc-400 truncate">
                      {gamification?.currentUserRank
                        ? `Peringkat Anda #${gamification.currentUserRank} dari ${gamification.totalActiveClassMembers} siswa`
                        : 'Pantau posisi belajar antar siswa Dojo'}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#6366F1] dark:text-indigo-300 shrink-0">Lihat →</span>
              </button>
            </section>

            {/* Active Exam Resume Notice with Saved Progress */}
            {activeExam && (
              <section className="bento-card border-[#FDBA74] dark:border-amber-500/40 bg-[#FFFBEB] dark:bg-[#1E1B16] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2.5 flex-1">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FEF3C7] dark:bg-amber-500/20 border border-[#FCD34D] dark:border-amber-400/35 text-[#B45309] dark:text-amber-300 text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-[#FF4F38] animate-pulse" />
                    <span>Ujian Sedang Berjalan · Tersimpan Otomatis</span>
                  </div>
                  <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                    Step {activeExam.stepNumber} — Terjawab{' '}
                    <span className="font-mono-tabular text-[#10B981]">
                      {activeExam.answeredCount}/{activeExam.totalQuestions}
                    </span>{' '}
                    soal · Sisa waktu{' '}
                    <span className="font-mono-tabular text-[#FF4F38]">
                      {formatMmSs(activeExam.remainingSeconds)}
                    </span>
                  </h2>
                  <div className="w-full max-w-md h-2 rounded-full bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#10B981] transition-all"
                      style={{
                        width: `${
                          activeExam.totalQuestions > 0
                            ? Math.min(
                                100,
                                Math.round((activeExam.answeredCount / activeExam.totalQuestions) * 100),
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-zinc-300">
                    Terakhir di Soal #{activeExam.currentIndex + 1} · Disimpan{' '}
                    {new Date(activeExam.updatedAt).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    . Lanjutkan dari soal terakhir atau mulai ulang dari awal.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartStep(activeExam.stepNumber)}
                    disabled={startingStep !== null}
                    className="bento-cta min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    <span>Lanjutkan Ujian</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRestartStep(activeExam.stepNumber)}
                    disabled={startingStep !== null}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/15 hover:bg-[#F5F5F4] dark:hover:bg-white/15 text-[#1E2238] dark:text-white font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Ulangi dari Awal</span>
                  </button>
                </div>
              </section>
            )}

            {/* Steps / Packages Grid with Filter & Search */}
            <section id="steps-section" className="space-y-4 scroll-mt-20">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">Daftar Step Simulasi JFT-Basic</h2>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                    Step 1–24 berjenjang (≥ 220) ·{' '}
                    <strong className="text-[#B45309] dark:text-amber-300">Step 25–34 Krusial terbuka untuk semua siswa</strong>
                  </p>
                </div>

                {/* Search Input */}
                <div className="relative w-full md:w-64">
                  <Search className="w-4 h-4 text-[#64748B] dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={stepSearch}
                    onChange={(e) => setStepSearch(e.target.value)}
                    placeholder="Cari nomor atau judul Step..."
                    aria-label="Cari nomor atau judul Step"
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/15"
                  />
                </div>
              </div>

              {/* Filter Chips */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {(
                  [
                    { id: 'all', label: `Semua (${steps.length})` },
                    { id: 'open', label: `Siap Dikerjakan (${openReadyCount})` },
                    { id: 'crucial', label: `Step Krusial 25–34 (${crucialStepsCount})` },
                    { id: 'passed', label: `Sudah Lulus (${passedStepsCount})` },
                    { id: 'locked', label: 'Terkunci' },
                  ] as const
                ).map((chip) => {
                  const active = stepFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setStepFilter(chip.id)}
                      className={`min-h-[34px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#1E2238] dark:bg-[#6366F1] border-[#1E2238] dark:border-[#6366F1] text-white'
                          : 'bg-white dark:bg-[#131722] border-[#E5E5E2] dark:border-white/12 text-[#64748B] dark:text-zinc-400 hover:text-[#1E2238] dark:hover:text-white hover:border-[#D4D4CE]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {filteredSteps.length === 0 ? (
                <div className="bento-card p-8 text-center text-sm text-[#64748B] dark:text-zinc-400">
                  Tidak ada Step yang cocok dengan filter atau kata kunci Anda.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredSteps.map((step) => {
                    const isCrucialOpen = step.stepNumber >= 25 && step.stepNumber <= 34;
                    const isLocked = !step.unlocked;
                    const draft = step.inProgress;
                    const hasDraft = Boolean(draft);
                    const needRetake = !isLocked && step.bestScore !== null && !step.passed;
                    const draftPct =
                      draft && draft.totalQuestions > 0
                        ? Math.min(100, Math.round((draft.answeredCount / draft.totalQuestions) * 100))
                        : 0;
                    const bestPct =
                      step.bestScore !== null && step.maxScore > 0
                        ? Math.min(100, Math.round((step.bestScore / step.maxScore) * 100))
                        : 0;

                    return (
                      <div
                        key={step.stepNumber}
                        className={`rounded-[20px] border p-5 flex flex-col justify-between gap-4 transition-all ${
                          isLocked
                            ? 'border-[#E5E5E2] dark:border-white/[0.07] opacity-70 bg-[#F8F8F6] dark:bg-[#10131C]'
                            : hasDraft
                              ? 'bg-white dark:bg-[#1A151B] border-[#FF4F38]/60 shadow-[0_6px_20px_-10px_rgba(255,79,56,0.28)]'
                              : isCrucialOpen
                                ? 'bg-white dark:bg-[#181612] border-[#F59E0B]/55 hover:border-[#F59E0B]'
                                : step.passed
                                  ? 'bg-white dark:bg-[#121C18] border-[#10B981]/45 hover:border-[#10B981]'
                                  : 'bg-white dark:bg-[#131722] border-[#E5E5E2] dark:border-white/10 hover:border-[#D4D4CE] dark:hover:border-white/25 shadow-[0_2px_10px_-4px_rgba(30,34,56,0.06)]'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="inline-flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-md font-mono-tabular font-bold text-[11px] ${
                                  isLocked
                                    ? 'bg-[#F5F5F4] dark:bg-white/10 text-[#64748B] dark:text-zinc-400'
                                    : isCrucialOpen
                                      ? 'bg-[#FEF3C7] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300'
                                      : step.passed
                                        ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#059669] dark:text-emerald-300'
                                        : 'bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#6366F1] dark:text-indigo-300'
                                }`}
                              >
                                STEP {String(step.stepNumber).padStart(2, '0')}
                              </span>
                              <span className="text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                                {step.questionCount} Soal · {step.durationMinutes}m
                              </span>
                            </div>

                            {isLocked ? (
                              <span className="inline-flex items-center gap-1 text-[#64748B] dark:text-zinc-400 font-semibold">
                                <Lock className="w-3.5 h-3.5" />
                                Terkunci
                              </span>
                            ) : hasDraft ? (
                              <span className="inline-flex items-center gap-1 text-[#FF4F38] dark:text-red-300 font-semibold">
                                <Clock className="w-3.5 h-3.5" />
                                Berjalan
                              </span>
                            ) : step.passed ? (
                              <span className="inline-flex items-center gap-1 text-[#10B981] font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Lulus
                              </span>
                            ) : isCrucialOpen ? (
                              <span className="inline-flex items-center gap-1 text-[#F59E0B] font-semibold">
                                <Star className="w-3.5 h-3.5 fill-[#F59E0B]" />
                                Krusial
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#6366F1] dark:text-indigo-300 font-semibold">
                                <Unlock className="w-3.5 h-3.5" />
                                Terbuka
                              </span>
                            )}
                          </div>

                          <div>
                            <h3 className="text-base font-bold text-[#1E2238] dark:text-white leading-snug">{step.title}</h3>
                            <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-1.5 leading-relaxed line-clamp-2">
                              {step.subtitle}
                            </p>
                          </div>

                          {draft && (
                            <div className="pt-2.5 border-t border-[#E5E5E2] dark:border-white/10 space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-[#1E2238] dark:text-amber-200 font-medium">
                                  Progres: {draft.answeredCount}/{draft.totalQuestions} (Soal #{draft.currentIndex + 1})
                                </span>
                                <span className="font-mono-tabular text-[#FF4F38] dark:text-red-300 font-semibold">
                                  {formatMmSs(draft.remainingSeconds)}
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#F1F1EE] dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#10B981]"
                                  style={{ width: `${draftPct}%` }}
                                />
                              </div>
                            </div>
                          )}

                          {step.attemptCount > 0 && step.bestScore !== null && (
                            <div className="pt-2.5 border-t border-[#E5E5E2] dark:border-white/10 space-y-2 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="text-[#64748B] dark:text-zinc-400">
                                  Skor Terbaik ({step.attemptCount}x)
                                </span>
                                <span
                                  className={`font-bold font-mono-tabular ${
                                    step.passed ? 'text-[#10B981]' : 'text-[#F59E0B]'
                                  }`}
                                >
                                  {step.bestScore} / {step.maxScore}
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#F1F1EE] dark:bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    step.passed ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                                  }`}
                                  style={{ width: `${bestPct}%` }}
                                />
                              </div>
                              {step.attemptCount > 1 && step.latestScore !== null && (
                                <div className="flex items-center justify-between text-[#64748B] dark:text-zinc-400">
                                  <span>Percobaan Terakhir</span>
                                  <span className="font-mono-tabular text-[#1E2238] dark:text-zinc-200 font-semibold">
                                    {step.latestScore} / {step.maxScore}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2 pt-1">
                          {isLocked ? (
                            <div className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F5F5F4] dark:bg-white/[0.04] border border-[#E5E5E2] dark:border-white/10 text-xs text-[#64748B] dark:text-zinc-400 flex items-center justify-center gap-2 text-center">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>Lulus Step {step.stepNumber - 1} (≥ 220) untuk membuka</span>
                            </div>
                          ) : step.questionCount === 0 ? (
                            <div className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F5F5F4] dark:bg-white/[0.04] border border-[#E5E5E2] dark:border-white/10 text-xs text-[#64748B] dark:text-zinc-400 flex items-center justify-center text-center">
                              Soal belum diunggah Anggi Sensei
                            </div>
                          ) : hasDraft ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={startingStep !== null}
                                onClick={() => onStartStep(step.stepNumber)}
                                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bento-cta font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                              >
                                <Play className="w-4 h-4" />
                                <span>
                                  {startingStep === step.stepNumber ? 'Memuat...' : 'Lanjutkan'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={startingStep !== null}
                                onClick={() => setConfirmRestartStep(step.stepNumber)}
                                title="Ulangi dari Soal #1"
                                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/15 hover:bg-[#F5F5F4] dark:hover:bg-white/15 text-[#1E2238] dark:text-white font-semibold text-xs flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Ulangi</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={startingStep !== null}
                              onClick={() =>
                                step.attemptCount > 0
                                  ? onRestartStep(step.stepNumber)
                                  : onStartStep(step.stepNumber)
                              }
                              className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60 ${
                                needRetake
                                  ? 'bg-[#F59E0B] hover:bg-[#D97706] text-white'
                                  : step.passed
                                    ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/30 border border-[#10B981]/35 text-[#059669] dark:text-emerald-200'
                                    : 'bg-[#1E2238] dark:bg-[#FF4F38] hover:bg-[#2B3150] dark:hover:bg-[#F0422B] text-white'
                              }`}
                            >
                              {startingStep === step.stepNumber ? (
                                <span>Memuat Soal...</span>
                              ) : needRetake ? (
                                <>
                                  <RotateCcw className="w-4 h-4" />
                                  <span>Ulangi Step {step.stepNumber} (Wajib ≥ 220)</span>
                                </>
                              ) : step.passed ? (
                                <>
                                  <RotateCcw className="w-4 h-4" />
                                  <span>Ulangi Lagi Step {step.stepNumber}</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-4 h-4" />
                                  <span>Mulai Simulasi Step {step.stepNumber}</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Saved In-Progress & Completed Attempt History */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">Riwayat Progres &amp; Hasil Simulasi Anda</h2>
                <span className="text-xs text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                  {inProgressSteps.length > 0 && `${inProgressSteps.length} sedang dikerjakan · `}
                  {attempts.length} selesai
                </span>
              </div>

              {inProgressSteps.length === 0 && attempts.length === 0 ? (
                <div className="bento-card p-6 text-sm text-[#64748B] dark:text-zinc-400">
                  Belum ada progres atau riwayat latihan. Pilih Step 1 di atas untuk mulai mengerjakan
                  simulasi JFT-Basic pertama Anda.
                </div>
              ) : (
                <div className="bento-card divide-y divide-[#E5E5E2] dark:divide-white/10 overflow-hidden">
                  {/* Saved In-Progress Sessions */}
                  {inProgressSteps.map((step) => {
                    const draft = step.inProgress!;
                    return (
                      <div
                        key={`draft-${step.stepNumber}`}
                        className="p-4 sm:p-5 bg-[#FFFBEB] dark:bg-amber-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-zinc-400">
                            <span className="font-semibold text-[#1E2238] dark:text-white">{step.title}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#B45309] dark:text-amber-300 font-semibold">Sedang Dikerjakan</span>
                            <span aria-hidden="true">·</span>
                            <span>Disimpan {new Date(draft.updatedAt).toLocaleString('id-ID')}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-sm">
                            <span className="font-bold font-mono-tabular text-[#059669] dark:text-emerald-300">
                              Terjawab {draft.answeredCount} / {draft.totalQuestions} soal
                            </span>
                            <span className="text-xs text-[#64748B] dark:text-zinc-400">
                              Terakhir di Soal #{draft.currentIndex + 1} · Sisa waktu{' '}
                              <strong className="font-mono-tabular text-[#FF4F38] dark:text-red-300">
                                {formatMmSs(draft.remainingSeconds)}
                              </strong>
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            disabled={startingStep !== null}
                            onClick={() => onStartStep(step.stepNumber)}
                            className="min-h-[40px] px-4 py-2 rounded-xl bento-cta text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Lanjutkan</span>
                          </button>
                          <button
                            type="button"
                            disabled={startingStep !== null}
                            onClick={() => setConfirmRestartStep(step.stepNumber)}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/15 hover:bg-[#F5F5F4] dark:hover:bg-white/15 text-[#1E2238] dark:text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Ulangi dari Awal</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Completed Attempts */}
                  {attempts.map((attempt) => {
                    const tryNum = attemptOrdinalById[attempt.id] || 1;
                    const canRetake = unlockedStepSet.has(attempt.stepNumber);
                    return (
                      <div
                        key={attempt.id}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAFAF9] dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-zinc-400">
                            <span className="font-semibold text-[#1E2238] dark:text-white">{attempt.stepTitle}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#1E2238] dark:text-zinc-300 font-medium">Percobaan ke-{tryNum}</span>
                            <span aria-hidden="true">·</span>
                            <span>{new Date(attempt.submittedAt).toLocaleString('id-ID')}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDurationIndo(attempt.durationSecondsUsed)}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-lg font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
                              {attempt.score} / {attempt.maxScore}
                            </span>
                            <span className="text-xs text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                              ({attempt.correctCount}/{attempt.totalQuestions} benar)
                            </span>
                            {attempt.passed ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#10B981]/30 text-xs font-semibold text-[#059669] dark:text-emerald-300">
                                <Award className="w-3.5 h-3.5" />
                                LULUS
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF2F2] dark:bg-red-500/15 border border-[#FECACA] dark:border-red-400/25 text-xs font-semibold text-[#DC2626] dark:text-red-300">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                WAJIB MENGULANG
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {canRetake && (
                            <button
                              type="button"
                              disabled={startingStep !== null}
                              onClick={() => {
                                const hasStepDraft = inProgressSteps.some(
                                  (s) => s.stepNumber === attempt.stepNumber,
                                );
                                if (hasStepDraft) {
                                  setConfirmRestartStep(attempt.stepNumber);
                                } else {
                                  onRestartStep(attempt.stepNumber);
                                }
                              }}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Ulangi Lagi</span>
                            </button>
                          )}
                          {attempt.passed && (
                            <button
                              type="button"
                              disabled={certBusyId === attempt.id}
                              onClick={async () => {
                                setCertBusyId(attempt.id);
                                try {
                                  await downloadCertificatePng(attempt);
                                } finally {
                                  setCertBusyId(null);
                                }
                              }}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FFFBEB] dark:bg-amber-500/15 border border-[#FCD34D] dark:border-amber-400/35 text-[#B45309] dark:text-amber-300 hover:bg-[#FEF3C7] dark:hover:bg-amber-500/25 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Sertifikat</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onViewAttempt(attempt)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1E2238] dark:bg-white/10 hover:bg-[#2B3150] dark:hover:bg-white/15 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            Lihat Evaluasi
                          </button>
                          <a
                            href={buildWhatsappUrl(attempt)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#10B981]/35 text-[#059669] dark:text-emerald-300 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap"
                          >
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Personal Score Trend Chart & 4-Section Weakness Radar */}
            {gamification && (
              <StudentInsightsPanel attempts={attempts} gamification={gamification} />
            )}
          </>
        )}

        {activeTab === 'leaderboard' && gamification && (
          <section className="space-y-6 animate-fade-up">
            {/* Overall Class Leaderboard */}
            <div className="bento-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FEF3C7] dark:bg-amber-500/20 border border-[#FDE68A] dark:border-amber-400/30 text-[#F59E0B] dark:text-amber-300 flex items-center justify-center">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                      Papan Peringkat Kelas
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-zinc-400">Urutan berdasarkan Step terbuka &amp; rata-rata skor</p>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-full bg-[#F5F5F4] dark:bg-white/10 border border-[#E5E5E2] dark:border-white/10 text-xs text-[#1E2238] dark:text-zinc-200">
                  Posisi Anda:{' '}
                  <strong className="text-[#10B981] font-mono-tabular">
                    {gamification.currentUserRank
                      ? `#${gamification.currentUserRank} dari ${gamification.totalActiveClassMembers} siswa`
                      : 'Belum ada'}
                  </strong>
                </span>
              </div>

              {/* Top 3 Podium Cards */}
              {gamification.classLeaderboard.length >= 3 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {gamification.classLeaderboard.slice(0, 3).map((entry) => {
                    const podiumStyle =
                      entry.rank === 1
                        ? 'bg-[#FFFBEB] dark:bg-amber-500/15 border-[#FCD34D] dark:border-amber-400/45'
                        : entry.rank === 2
                          ? 'bg-[#F8FAFC] dark:bg-white/[0.06] border-[#CBD5E1] dark:border-white/20'
                          : 'bg-[#FFF7ED] dark:bg-orange-500/15 border-[#FDBA74] dark:border-orange-400/40';
                    const rankBadge =
                      entry.rank === 1
                        ? 'bg-[#F59E0B] text-white'
                        : entry.rank === 2
                          ? 'bg-[#64748B] text-white'
                          : 'bg-[#EA580C] text-white';
                    return (
                      <div key={entry.username} className={`rounded-2xl border p-4 space-y-2 ${podiumStyle}`}>
                        <div className="flex items-center justify-between">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold font-mono-tabular ${rankBadge}`}>
                            #{entry.rank}
                          </span>
                          <span className="text-xs font-mono-tabular font-bold text-[#059669] dark:text-emerald-300">
                            Step {entry.unlockedStep}
                          </span>
                        </div>
                        <div className="font-bold text-[#1E2238] dark:text-white truncate">
                          {entry.fullName}{' '}
                          {entry.isCurrentUser && <span className="text-xs text-[#FF4F38] dark:text-red-400">(Anda)</span>}
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                          <span>{entry.passedStepsCount} Lulus</span>
                          <span className="text-[#1E2238] dark:text-white font-bold">Avg {entry.averageScore}/250</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="divide-y divide-[#E5E5E2] dark:divide-white/10 rounded-2xl border border-[#E5E5E2] dark:border-white/10 overflow-hidden bg-white dark:bg-[#0B0D13]/70">
                {gamification.classLeaderboard.length === 0 ? (
                  <div className="p-6 text-sm text-[#64748B] dark:text-zinc-400 text-center">
                    Belum ada data peringkat kelas.
                  </div>
                ) : (
                  gamification.classLeaderboard.map((entry) => (
                    <div
                      key={entry.username}
                      className={`px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
                        entry.isCurrentUser ? 'bg-[#FFF1F2] dark:bg-red-950/35 border-l-4 border-l-[#FF4F38]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-full font-bold text-xs font-mono-tabular flex items-center justify-center shrink-0 ${
                            entry.rank === 1
                              ? 'bg-[#F59E0B] text-white'
                              : entry.rank === 2
                                ? 'bg-[#64748B] text-white'
                                : entry.rank === 3
                                  ? 'bg-[#EA580C] text-white'
                                  : 'bg-[#F5F5F4] dark:bg-white/10 text-[#1E2238] dark:text-zinc-300'
                          }`}
                        >
                          #{entry.rank}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#1E2238] dark:text-white truncate">
                            {entry.fullName}{' '}
                            {entry.isCurrentUser && (
                              <span className="text-xs text-[#FF4F38] dark:text-red-400 font-semibold">(Anda)</span>
                            )}
                          </div>
                          <div className="text-xs text-[#64748B] dark:text-zinc-400">
                            @{entry.username} · {entry.passedStepsCount} Step Lulus ·{' '}
                            {entry.totalAttempts}x percobaan
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs font-mono-tabular shrink-0">
                        <div className="text-right">
                          <div className="text-[#64748B] dark:text-zinc-400">Terbuka</div>
                          <div className="font-bold text-[#059669] dark:text-emerald-400">Step {entry.unlockedStep}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[#64748B] dark:text-zinc-400">Rata-rata</div>
                          <div className="font-bold text-[#1E2238] dark:text-white">{entry.averageScore}/250</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Per-Step Top 10 Leaderboard */}
            <div className="bento-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white">
                  Top 10 Nilai Tertinggi Per Step
                </h3>
                <select
                  value={leaderboardStep}
                  onChange={(e) => setLeaderboardStep(Number(e.target.value))}
                  aria-label="Pilih Step papan peringkat"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B0D13] border border-[#E5E5E2] dark:border-white/15 text-xs text-[#1E2238] dark:text-zinc-200"
                >
                  {steps.map((s) => (
                    <option key={s.stepNumber} value={s.stepNumber}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              {(() => {
                const list = gamification.stepLeaderboards[leaderboardStep] || [];
                if (list.length === 0) {
                  return (
                    <div className="rounded-2xl border border-[#E5E5E2] dark:border-white/10 bg-[#FAFAF9] dark:bg-[#0B0D13]/70 p-6 text-sm text-[#64748B] dark:text-zinc-400 text-center">
                      Belum ada nilai masuk untuk Step {leaderboardStep}.
                    </div>
                  );
                }
                return (
                  <div className="divide-y divide-[#E5E5E2] dark:divide-white/10 rounded-2xl border border-[#E5E5E2] dark:border-white/10 overflow-hidden bg-white dark:bg-[#0B0D13]/70">
                    {list.map((row) => (
                      <div
                        key={`${leaderboardStep}-${row.username}`}
                        className={`px-4 py-3 flex items-center justify-between gap-3 ${
                          row.isCurrentUser ? 'bg-[#FFF1F2] dark:bg-red-950/35 border-l-4 border-l-[#FF4F38]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 text-center font-mono-tabular font-bold text-xs text-[#64748B] dark:text-zinc-300">
                            #{row.rank}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#1E2238] dark:text-white truncate">
                              {row.fullName}{' '}
                              {row.isCurrentUser && (
                                <span className="text-xs text-[#FF4F38] dark:text-red-400">(Anda)</span>
                              )}
                            </div>
                            <div className="text-xs text-[#64748B] dark:text-zinc-400">
                              Waktu: {formatDurationIndo(row.durationSecondsUsed)}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tabular font-bold text-sm text-[#059669] dark:text-emerald-400 shrink-0">
                          {row.score} / {row.maxScore}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </section>
        )}

        {activeTab === 'badges' && gamification && (
          <section className="space-y-6 animate-fade-up">
            {/* Streak & Achievement Badges */}
            <div className="bento-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                    Lencana Pencapaian &amp; Streak Harian
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-1">
                    Streak aktif:{' '}
                    <strong className="text-[#F59E0B]">{gamification.currentStreakDays} hari</strong>{' '}
                    · Rekor terpanjang:{' '}
                    <strong className="text-[#1E2238] dark:text-white">{gamification.bestStreakDays} hari</strong> ·{' '}
                    {gamification.activeToday
                      ? 'Sudah latihan hari ini!'
                      : 'Kerjakan 1 TO hari ini untuk menjaga streak.'}
                  </p>
                </div>
                <span className="px-3.5 py-1.5 rounded-full bg-[#F5F5F4] dark:bg-white/10 border border-[#E5E5E2] dark:border-white/10 text-xs font-bold text-[#1E2238] dark:text-zinc-200 font-mono-tabular">
                  {earnedBadgesCount} / {totalBadgesCount} Terbuka
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {gamification.badges.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-2xl border p-4 flex items-start gap-3.5 transition-all ${
                      b.earned
                        ? b.tier === 'gold'
                          ? 'bg-[#FFFBEB] dark:bg-amber-500/15 border-[#FCD34D] dark:border-amber-400/50'
                          : 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#A7F3D0] dark:border-emerald-500/40'
                        : 'bg-[#FAFAF9] dark:bg-white/[0.03] border-[#E5E5E2] dark:border-white/10 opacity-65'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        b.earned
                          ? b.tier === 'gold'
                            ? 'bg-[#FEF3C7] dark:bg-amber-500/20 text-[#F59E0B] dark:text-amber-300'
                            : 'bg-[#D1FAE5] dark:bg-emerald-500/20 text-[#10B981] dark:text-emerald-300'
                          : 'bg-[#F5F5F4] dark:bg-white/5 text-[#94A3B8] dark:text-zinc-500'
                      }`}
                    >
                      <BadgeIcon icon={b.icon} />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-bold text-[#1E2238] dark:text-white">{b.title}</div>
                      <p className="text-xs text-[#64748B] dark:text-zinc-400 leading-relaxed">{b.description}</p>
                      {b.earned && b.earnedDetail && (
                        <div className="text-[11px] font-semibold text-[#059669] dark:text-emerald-300">
                          ✓ {b.earnedDetail}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Digital Certificates Showcase */}
            <div className="bento-card p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white">
                  Kartu Kelulusan Digital (&ldquo;Siap JFT-Basic&rdquo;)
                </h3>
                <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                  Setiap Step yang lulus (≥ 220/250) menghasilkan kartu kelulusan resmi bertanda tangan Anggi Sensei. Skor ≥ 235 mendapat Predikat Emas!
                </p>
              </div>

              {passedCertificates.length === 0 ? (
                <div className="rounded-2xl border border-[#E5E5E2] dark:border-white/10 bg-[#FAFAF9] dark:bg-[#0B0D13]/70 p-6 text-sm text-[#64748B] dark:text-zinc-400 text-center">
                  Lulus minimal 1 Step (skor ≥ 220/250) untuk membuka Sertifikat Kelulusan Digital Anda.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {passedCertificates.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                        a.score >= 235
                          ? 'bg-[#FFFBEB] dark:bg-amber-500/15 border-[#FCD34D] dark:border-amber-400/50'
                          : 'bg-[#FAFAF9] dark:bg-white/[0.04] border-[#E5E5E2] dark:border-white/15'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className={`font-bold ${
                              a.score >= 235 ? 'text-[#B45309] dark:text-amber-300' : 'text-[#059669] dark:text-emerald-300'
                            }`}
                          >
                            {a.score >= 235 ? '★ PREDIKAT EMAS' : '✓ LULUS STANDAR'}
                          </span>
                          <span className="text-[#64748B] dark:text-zinc-400">
                            {new Date(a.submittedAt).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                        <div className="text-base font-bold text-[#1E2238] dark:text-white">{a.stepTitle}</div>
                        <div className="text-xs text-[#64748B] dark:text-zinc-300 font-mono-tabular">
                          Skor Terbaik: <strong className="text-[#1E2238] dark:text-white">{a.score} / {a.maxScore}</strong> ({a.correctCount}/
                          {a.totalQuestions} benar)
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={certBusyId === a.id}
                          onClick={async () => {
                            setCertBusyId(a.id);
                            try {
                              await downloadCertificatePng(a);
                            } finally {
                              setCertBusyId(null);
                            }
                          }}
                          className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bento-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Unduh PNG</span>
                        </button>
                        <button
                          type="button"
                          disabled={certBusyId === a.id}
                          onClick={async () => {
                            setCertBusyId(a.id);
                            try {
                              await shareCertificateCard(a);
                            } finally {
                              setCertBusyId(null);
                            }
                          }}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/15 hover:bg-[#F5F5F4] dark:hover:bg-white/15 text-[#1E2238] dark:text-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Bagikan</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'practice' && (
          <PracticeHubView
            maxUnlockedStep={user.unlockedStep}
            initialMode={practiceInitMode}
            initialStepFilter={practiceInitStep}
          />
        )}

        {activeTab === 'bunpou' && <RangkumanBunpou onBack={() => setActiveTab('overview')} />}

        {activeTab === 'irodori' && <IrodoriA1Menu onBack={() => setActiveTab('overview')} />}
      </main>

      {/* Clean Mobile Bottom Navigation Pill Bar */}
      <nav
        aria-label="Navigasi cepat bawah"
        className="md:hidden fixed bottom-3 inset-x-3 z-40 bento-bottom-nav rounded-[22px] px-1.5 py-1.5"
      >
        <div className="grid grid-cols-6 gap-0.5">
          {(
            [
              { id: 'overview', label: 'Home', icon: Home },
              { id: 'irodori', label: 'Irodori', icon: GraduationCap },
              { id: 'bunpou', label: 'Bunpou', icon: BookMarked },
              { id: 'cbt', label: 'CBT', icon: MonitorCheck },
              { id: 'practice', label: 'Latihan', icon: Zap },
              { id: 'badges', label: 'Profil', icon: User },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isCbt = item.id === 'cbt';
            const active = isCbt ? false : activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (isCbt) {
                    scrollToStepsSection();
                  } else {
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className={`min-h-[46px] py-1 px-1 rounded-[16px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'bg-[#EEF2FF] dark:bg-[#6366F1]/25 text-[#6366F1] dark:text-indigo-300'
                    : 'text-[#64748B] dark:text-zinc-400 hover:text-[#1E2238] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-bold leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Confirm Restart In-Progress Draft Modal */}
      {confirmRestartStep !== null && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md bento-card p-6 space-y-4">
            <div className="flex items-start gap-3">
              <RotateCcw className="w-6 h-6 text-[#F59E0B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[#1E2238] dark:text-white">
                  Ulangi Step {confirmRestartStep} dari Awal?
                </h3>
                <p className="text-sm text-[#64748B] dark:text-zinc-300 leading-relaxed">
                  Progres yang sedang dikerjakan pada Step {confirmRestartStep} akan diganti dengan
                  percobaan baru mulai dari Soal #1 (waktu 60 menit penuh). Semua riwayat nilai yang
                  sudah selesai tetap tersimpan.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRestartStep(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/15 text-sm font-semibold text-[#1E2238] dark:text-zinc-200 hover:bg-[#F5F5F4] dark:hover:bg-white/10"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={startingStep !== null}
                onClick={() => {
                  const target = confirmRestartStep;
                  setConfirmRestartStep(null);
                  onRestartStep(target);
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bento-cta text-sm font-semibold"
              >
                Ya, Ulangi dari Awal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
