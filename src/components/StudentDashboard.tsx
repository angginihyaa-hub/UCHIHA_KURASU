import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  Flame,
  Headphones,
  Lock,
  LogOut,
  MessageCircle,
  Play,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Star,
  Trophy,
  Unlock,
  Zap,
} from 'lucide-react';
import type { StudentDashboardResponse } from '../lib/api';
import { downloadCertificatePng, shareCertificateCard } from '../lib/certificate';
import { buildWhatsappUrl, formatDurationIndo } from '../lib/whatsapp';
import type { ExamAttempt, StudentBadge } from '../types/jft';
import { DojoBrandLockup } from './DojoBrand';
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

type DashboardTab = 'overview' | 'leaderboard' | 'badges' | 'practice' | 'bunpou';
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

  // Compute attempt sequence number per step (1 = first try, 2 = second try, etc.)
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

  return (
    <div className="dojo-shell dojo-grid-bg text-[#F3F4F6] flex flex-col">
      {/* Top Bar Contract: 3 zones */}
      <header className="md:sticky md:top-0 z-30 dojo-header">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          <DojoBrandLockup size="md" subtitle="Portal Peserta" />

          <div className="hidden md:flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs">
            <span className="w-6 h-6 rounded-full bg-gradient-to-br from-red-500 to-red-700 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
              {getInitials(user.fullName)}
            </span>
            <span className="font-semibold text-white truncate max-w-[160px]">{user.fullName}</span>
            <span className="text-zinc-500">·</span>
            <span className="text-zinc-400">@{user.username}</span>
            <span className="px-2 py-0.5 rounded-full bg-red-500/15 border border-red-400/30 text-red-300 font-bold">
              Step {user.unlockedStep}
            </span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-semibold text-zinc-100 flex items-center gap-2 whitespace-nowrap shrink-0 transition-all"
          >
            <LogOut className="w-3.5 h-3.5 text-zinc-400" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-7 animate-fade-up">
        {/* Welcome & Progress Command Hero */}
        <section className="relative overflow-hidden rounded-3xl dojo-card p-5 sm:p-7">
          <div className="pointer-events-none absolute -top-24 -right-16 w-64 h-64 rounded-full bg-red-600/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-amber-500/10 blur-3xl" />

          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/15 border border-red-400/25 text-xs font-semibold text-red-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Dojo Simulasi JFT-Basic · Pengajar: Anggi Sensei</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight [text-wrap:balance]">
                Selamat datang, {user.fullName}
              </h1>
              <p className="text-sm text-zinc-300 leading-relaxed">
                Setiap simulasi berdurasi <strong className="text-white">60 menit</strong> dengan skala
                penilaian maksimal <strong className="text-white">250</strong>. Progres &amp; riwayat nilai
                tersimpan otomatis, dan setiap Step terbuka dapat{' '}
                <strong className="text-white">diulang berkali-kali</strong> hingga mantap.
              </p>

              {/* Overall Step Mastery Bar */}
              <div className="pt-1 space-y-1.5 max-w-md">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 font-medium">Progres Kelulusan Dojo</span>
                  <span className="font-mono-tabular font-bold text-emerald-300">
                    {passedStepsCount}/{steps.length || 34} Step Lulus ({overallCompletionPct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400 transition-all duration-500"
                    style={{ width: `${Math.max(overallCompletionPct, passedStepsCount > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
              <div className="p-3.5 rounded-2xl dojo-subcard text-center">
                <div className="w-8 h-8 mx-auto rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center mb-1.5">
                  <Flame className="w-4 h-4" />
                </div>
                <div className="text-lg font-extrabold text-amber-300 font-mono-tabular">
                  {gamification ? gamification.currentStreakDays : 0}h
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Streak Harian</div>
              </div>

              <div className="p-3.5 rounded-2xl dojo-subcard text-center">
                <div className="w-8 h-8 mx-auto rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-1.5">
                  <Trophy className="w-4 h-4" />
                </div>
                <div className="text-lg font-extrabold text-emerald-300 font-mono-tabular">
                  {gamification?.currentUserRank
                    ? `#${gamification.currentUserRank}/${gamification.totalActiveClassMembers}`
                    : '—'}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Peringkat Kelas</div>
              </div>

              <div className="p-3.5 rounded-2xl dojo-subcard text-center">
                <div className="w-8 h-8 mx-auto rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center mb-1.5">
                  <Award className="w-4 h-4" />
                </div>
                <div className="text-lg font-extrabold text-red-300 font-mono-tabular">
                  {earnedBadgesCount}/{totalBadgesCount}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Lencana</div>
              </div>

              <div className="p-3.5 rounded-2xl dojo-subcard text-center">
                <div className="w-8 h-8 mx-auto rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center mb-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div className="text-lg font-extrabold text-white font-mono-tabular">
                  {attempts.length}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Percobaan</div>
              </div>
            </div>
          </div>
        </section>

        {/* Sleek Dashboard Navigation Tabs */}
        <nav
          aria-label="Menu navigasi siswa"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar p-1.5 rounded-2xl dojo-subcard"
        >
          {(
            [
              { id: 'overview', label: 'Simulasi & Progres', icon: Play },
              { id: 'bunpou', label: 'Rangkuman Bunpou', icon: BookMarked },
              { id: 'leaderboard', label: 'Papan Peringkat', icon: Trophy },
              { id: 'badges', label: `Lencana & Sertifikat (${earnedBadgesCount})`, icon: Award },
              { id: 'practice', label: 'Latihan & Flashcard', icon: Zap },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'dojo-btn-primary text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {error && (
          <div className="p-4 rounded-2xl bg-red-950/60 border border-red-500/40 text-sm text-red-200 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {activeTab === 'overview' && (
          <>
            {/* Quick Practice & Bunpou Shortcut Strip */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <button
                type="button"
                onClick={() => openPracticeTab('wrong')}
                className="group p-4 sm:p-5 rounded-2xl dojo-card hover:border-red-500/40 text-left flex items-center justify-between gap-4 transition-all"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-400/25 text-red-400 flex items-center justify-center shrink-0">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-white group-hover:text-red-200 transition-colors">
                      Latihan Soal yang Pernah Salah
                    </div>
                    <p className="text-xs text-zinc-400">
                      Ulangi khusus soal keliru tanpa timer 60 menit untuk kejar nilai ≥ 220.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-red-500/10 text-xs font-semibold text-red-300 shrink-0 group-hover:bg-red-500/20 transition-colors">
                  Buka →
                </span>
              </button>

              <button
                type="button"
                onClick={() => openPracticeTab('flashcards')}
                className="group p-4 sm:p-5 rounded-2xl dojo-card hover:border-amber-500/40 text-left flex items-center justify-between gap-4 transition-all"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/25 text-amber-400 flex items-center justify-center shrink-0">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-white group-hover:text-amber-200 transition-colors">
                      Flashcard &amp; Kuis Kilat 5 Menit
                    </div>
                    <p className="text-xs text-zinc-400">
                      Pemanasan kosakata, kanji &amp; percakapan santai dari HP Anda.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-amber-500/10 text-xs font-semibold text-amber-300 shrink-0 group-hover:bg-amber-500/20 transition-colors">
                  Mulai →
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('bunpou')}
                className="group p-4 sm:p-5 rounded-2xl dojo-card hover:border-emerald-500/40 text-left flex items-center justify-between gap-4 transition-all"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/25 text-emerald-400 flex items-center justify-center shrink-0">
                    <BookMarked className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-white group-hover:text-emerald-200 transition-colors">
                      Rangkuman Bunpou (64 Pola A2)
                    </div>
                    <p className="text-xs text-zinc-400">
                      Kelompok A–O, perbandingan nuansa, mode latihan &amp; perubahan kata kerja.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-emerald-500/10 text-xs font-semibold text-emerald-300 shrink-0 group-hover:bg-emerald-500/20 transition-colors">
                  Baca →
                </span>
              </button>
            </section>

            {/* Active Exam Resume Notice with Saved Progress */}
            {activeExam && (
              <section className="rounded-3xl bg-gradient-to-r from-[#281318] via-[#1C1620] to-[#171A24] border border-red-500/45 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_14px_36px_-18px_rgba(220,38,38,0.5)]">
                <div className="space-y-2.5 flex-1">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/15 border border-red-400/30 text-red-300 text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
                    <span>Ujian Sedang Berjalan · Tersimpan Otomatis</span>
                  </div>
                  <h2 className="text-lg font-extrabold text-white">
                    Step {activeExam.stepNumber} — Terjawab{' '}
                    <span className="font-mono-tabular text-emerald-300">
                      {activeExam.answeredCount}/{activeExam.totalQuestions}
                    </span>{' '}
                    soal · Sisa waktu{' '}
                    <span className="font-mono-tabular text-red-300">
                      {formatMmSs(activeExam.remainingSeconds)}
                    </span>
                  </h2>
                  <div className="w-full max-w-md h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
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
                  <p className="text-xs text-zinc-300">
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
                    className="min-h-[46px] px-5 py-2.5 rounded-xl dojo-btn-primary text-white font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    <span>Lanjutkan Ujian</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRestartStep(activeExam.stepNumber)}
                    disabled={startingStep !== null}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl border border-white/20 hover:bg-white/10 text-zinc-200 font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Ulangi dari Awal</span>
                  </button>
                </div>
              </section>
            )}

            {/* Steps / Packages Grid with Filter & Search */}
            <section className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-white">Daftar Step Simulasi JFT-Basic</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Step 1–24 berjenjang (≥ 220) ·{' '}
                    <strong className="text-amber-300">Step 25–34 Krusial terbuka untuk semua siswa</strong>
                  </p>
                </div>

                {/* Search Input */}
                <div className="relative w-full md:w-64">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={stepSearch}
                    onChange={(e) => setStepSearch(e.target.value)}
                    placeholder="Cari nomor atau judul Step..."
                    aria-label="Cari nomor atau judul Step"
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#0B0D13]/90 border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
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
                          ? 'bg-red-500/20 border-red-400/50 text-red-200'
                          : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {filteredSteps.length === 0 ? (
                <div className="rounded-2xl dojo-card p-8 text-center text-sm text-zinc-400">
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
                        className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                          isLocked
                            ? 'bg-[#101218]/80 border-white/[0.06] opacity-75'
                            : hasDraft
                              ? 'bg-gradient-to-b from-[#25171C] to-[#151822] border-red-500/45 shadow-[0_12px_32px_-16px_rgba(220,38,38,0.4)]'
                              : isCrucialOpen
                                ? 'bg-gradient-to-b from-[#231D15] to-[#151822] border-amber-400/45 hover:border-amber-300/70'
                                : step.passed
                                  ? 'bg-gradient-to-b from-[#13201B] to-[#141720] border-emerald-500/35 hover:border-emerald-400/60'
                                  : 'dojo-card hover:border-white/25'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="inline-flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-md font-mono-tabular font-bold text-[11px] ${
                                  isLocked
                                    ? 'bg-white/5 text-zinc-400'
                                    : isCrucialOpen
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                                      : step.passed
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                                        : 'bg-red-500/20 text-red-300 border border-red-400/30'
                                }`}
                              >
                                STEP {String(step.stepNumber).padStart(2, '0')}
                              </span>
                              <span className="text-zinc-400 font-mono-tabular">
                                {step.questionCount} Soal · {step.durationMinutes}m
                              </span>
                            </div>

                            {isLocked ? (
                              <span className="inline-flex items-center gap-1 text-zinc-400 font-semibold">
                                <Lock className="w-3.5 h-3.5" />
                                Terkunci
                              </span>
                            ) : hasDraft ? (
                              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                                <Clock className="w-3.5 h-3.5" />
                                Berjalan
                              </span>
                            ) : step.passed ? (
                              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Lulus
                              </span>
                            ) : isCrucialOpen ? (
                              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                                <Star className="w-3.5 h-3.5" />
                                Krusial
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-red-300 font-semibold">
                                <Unlock className="w-3.5 h-3.5" />
                                Terbuka
                              </span>
                            )}
                          </div>

                          <div>
                            <h3 className="text-base font-bold text-white leading-snug">{step.title}</h3>
                            <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed line-clamp-2">
                              {step.subtitle}
                            </p>
                          </div>

                          {draft && (
                            <div className="pt-2.5 border-t border-white/10 space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-amber-200 font-medium">
                                  Progres: {draft.answeredCount}/{draft.totalQuestions} (Soal #{draft.currentIndex + 1})
                                </span>
                                <span className="font-mono-tabular text-red-300 font-semibold">
                                  {formatMmSs(draft.remainingSeconds)}
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-emerald-400"
                                  style={{ width: `${draftPct}%` }}
                                />
                              </div>
                            </div>
                          )}

                          {step.attemptCount > 0 && step.bestScore !== null && (
                            <div className="pt-2.5 border-t border-white/10 space-y-2 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="text-zinc-400">
                                  Skor Terbaik ({step.attemptCount}x)
                                </span>
                                <span
                                  className={`font-bold font-mono-tabular ${
                                    step.passed ? 'text-emerald-400' : 'text-amber-400'
                                  }`}
                                >
                                  {step.bestScore} / {step.maxScore}
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    step.passed ? 'bg-emerald-400' : 'bg-amber-400'
                                  }`}
                                  style={{ width: `${bestPct}%` }}
                                />
                              </div>
                              {step.attemptCount > 1 && step.latestScore !== null && (
                                <div className="flex items-center justify-between text-zinc-400">
                                  <span>Percobaan Terakhir</span>
                                  <span className="font-mono-tabular text-zinc-200 font-semibold">
                                    {step.latestScore} / {step.maxScore}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2 pt-1">
                          {isLocked ? (
                            <div className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B0D13]/80 border border-white/[0.08] text-xs text-zinc-400 flex items-center justify-center gap-2 text-center">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>Lulus Step {step.stepNumber - 1} (≥ 220) untuk membuka</span>
                            </div>
                          ) : step.questionCount === 0 ? (
                            <div className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B0D13]/80 border border-white/[0.08] text-xs text-zinc-400 flex items-center justify-center text-center">
                              Soal belum diunggah Anggi Sensei
                            </div>
                          ) : hasDraft ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={startingStep !== null}
                                onClick={() => onStartStep(step.stepNumber)}
                                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl dojo-btn-primary text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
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
                                className="min-h-[46px] px-3.5 py-2.5 rounded-xl border border-white/15 hover:bg-white/10 text-zinc-200 font-semibold text-xs flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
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
                              className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60 ${
                                needRetake
                                  ? 'bg-gradient-to-r from-amber-600 to-amber-700 hover:brightness-110 text-white shadow-[0_8px_20px_-8px_rgba(217,119,6,0.6)]'
                                  : step.passed
                                    ? 'bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-400/35 text-emerald-200'
                                    : 'dojo-btn-primary text-white'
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
                <h2 className="text-lg font-extrabold text-white">Riwayat Progres &amp; Hasil Simulasi Anda</h2>
                <span className="text-xs text-zinc-400 font-mono-tabular">
                  {inProgressSteps.length > 0 && `${inProgressSteps.length} sedang dikerjakan · `}
                  {attempts.length} selesai
                </span>
              </div>

              {inProgressSteps.length === 0 && attempts.length === 0 ? (
                <div className="rounded-2xl dojo-card p-6 text-sm text-zinc-400">
                  Belum ada progres atau riwayat latihan. Pilih Step 1 di atas untuk mulai mengerjakan
                  simulasi JFT-Basic pertama Anda.
                </div>
              ) : (
                <div className="rounded-2xl dojo-card divide-y divide-white/[0.08] overflow-hidden">
                  {/* Saved In-Progress Sessions */}
                  {inProgressSteps.map((step) => {
                    const draft = step.inProgress!;
                    return (
                      <div
                        key={`draft-${step.stepNumber}`}
                        className="p-4 sm:p-5 bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                            <span className="font-semibold text-white">{step.title}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300 font-semibold">Sedang Dikerjakan</span>
                            <span aria-hidden="true">·</span>
                            <span>Disimpan {new Date(draft.updatedAt).toLocaleString('id-ID')}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-sm">
                            <span className="font-bold font-mono-tabular text-emerald-300">
                              Terjawab {draft.answeredCount} / {draft.totalQuestions} soal
                            </span>
                            <span className="text-xs text-zinc-400">
                              Terakhir di Soal #{draft.currentIndex + 1} · Sisa waktu{' '}
                              <strong className="font-mono-tabular text-red-300">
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
                            className="min-h-[42px] px-4 py-2 rounded-xl dojo-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Lanjutkan</span>
                          </button>
                          <button
                            type="button"
                            disabled={startingStep !== null}
                            onClick={() => setConfirmRestartStep(step.stepNumber)}
                            className="min-h-[42px] px-4 py-2 rounded-xl border border-white/15 hover:bg-white/10 text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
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
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.025] transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                            <span className="font-semibold text-white">{attempt.stepTitle}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-zinc-300 font-medium">Percobaan ke-{tryNum}</span>
                            <span aria-hidden="true">·</span>
                            <span>{new Date(attempt.submittedAt).toLocaleString('id-ID')}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDurationIndo(attempt.durationSecondsUsed)}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-lg font-extrabold font-mono-tabular text-white">
                              {attempt.score} / {attempt.maxScore}
                            </span>
                            <span className="text-xs text-zinc-400 font-mono-tabular">
                              ({attempt.correctCount}/{attempt.totalQuestions} benar)
                            </span>
                            {attempt.passed ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-xs font-semibold text-emerald-300">
                                <Award className="w-3.5 h-3.5" />
                                LULUS
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/15 border border-red-400/25 text-xs font-semibold text-red-300">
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
                              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-600/90 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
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
                              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-amber-500/40 text-amber-300 hover:bg-amber-950/40 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Sertifikat</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onViewAttempt(attempt)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            Lihat Evaluasi
                          </button>
                          <a
                            href={buildWhatsappUrl(attempt)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/50 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap"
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
            <div className="rounded-3xl dojo-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-white">
                      Papan Peringkat Kelas
                    </h2>
                    <p className="text-xs text-zinc-400">Urutan berdasarkan Step terbuka &amp; rata-rata skor</p>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-300">
                  Posisi Anda:{' '}
                  <strong className="text-emerald-400 font-mono-tabular">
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
                        ? 'bg-gradient-to-b from-amber-500/20 to-[#11141D] border-amber-400/50'
                        : entry.rank === 2
                          ? 'bg-gradient-to-b from-zinc-300/15 to-[#11141D] border-zinc-400/40'
                          : 'bg-gradient-to-b from-orange-600/20 to-[#11141D] border-orange-500/40';
                    const rankBadge =
                      entry.rank === 1
                        ? 'bg-amber-400 text-black'
                        : entry.rank === 2
                          ? 'bg-zinc-200 text-black'
                          : 'bg-amber-700 text-white';
                    return (
                      <div key={entry.username} className={`rounded-2xl border p-4 space-y-2 ${podiumStyle}`}>
                        <div className="flex items-center justify-between">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold font-mono-tabular ${rankBadge}`}>
                            #{entry.rank}
                          </span>
                          <span className="text-xs font-mono-tabular font-bold text-emerald-300">
                            Step {entry.unlockedStep}
                          </span>
                        </div>
                        <div className="font-bold text-white truncate">
                          {entry.fullName}{' '}
                          {entry.isCurrentUser && <span className="text-xs text-red-400">(Anda)</span>}
                        </div>
                        <div className="flex items-center justify-between text-xs text-zinc-400 font-mono-tabular">
                          <span>{entry.passedStepsCount} Lulus</span>
                          <span className="text-white font-bold">Avg {entry.averageScore}/250</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="divide-y divide-white/[0.08] rounded-2xl dojo-subcard overflow-hidden">
                {gamification.classLeaderboard.length === 0 ? (
                  <div className="p-6 text-sm text-zinc-400 text-center">
                    Belum ada data peringkat kelas.
                  </div>
                ) : (
                  gamification.classLeaderboard.map((entry) => (
                    <div
                      key={entry.username}
                      className={`px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
                        entry.isCurrentUser ? 'bg-red-950/35 border-l-4 border-l-red-500' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-full font-bold text-xs font-mono-tabular flex items-center justify-center shrink-0 ${
                            entry.rank === 1
                              ? 'bg-amber-400 text-black'
                              : entry.rank === 2
                                ? 'bg-zinc-300 text-black'
                                : entry.rank === 3
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-white/10 text-zinc-300'
                          }`}
                        >
                          #{entry.rank}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">
                            {entry.fullName}{' '}
                            {entry.isCurrentUser && (
                              <span className="text-xs text-red-400 font-semibold">(Anda)</span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-400">
                            @{entry.username} · {entry.passedStepsCount} Step Lulus ·{' '}
                            {entry.totalAttempts}x percobaan
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs font-mono-tabular shrink-0">
                        <div className="text-right">
                          <div className="text-zinc-400">Terbuka</div>
                          <div className="font-bold text-emerald-400">Step {entry.unlockedStep}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-zinc-400">Rata-rata</div>
                          <div className="font-bold text-white">{entry.averageScore}/250</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Per-Step Top 10 Leaderboard */}
            <div className="rounded-3xl dojo-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-extrabold text-white">
                  Top 10 Nilai Tertinggi Per Step
                </h3>
                <select
                  value={leaderboardStep}
                  onChange={(e) => setLeaderboardStep(Number(e.target.value))}
                  aria-label="Pilih Step papan peringkat"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D13] border border-white/15 text-xs text-zinc-200"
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
                    <div className="rounded-2xl dojo-subcard p-6 text-sm text-zinc-400 text-center">
                      Belum ada nilai masuk untuk Step {leaderboardStep}.
                    </div>
                  );
                }
                return (
                  <div className="divide-y divide-white/[0.08] rounded-2xl dojo-subcard overflow-hidden">
                    {list.map((row) => (
                      <div
                        key={`${leaderboardStep}-${row.username}`}
                        className={`px-4 py-3 flex items-center justify-between gap-3 ${
                          row.isCurrentUser ? 'bg-red-950/35 border-l-4 border-l-red-500' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 text-center font-mono-tabular font-bold text-xs text-zinc-300">
                            #{row.rank}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white truncate">
                              {row.fullName}{' '}
                              {row.isCurrentUser && (
                                <span className="text-xs text-red-400">(Anda)</span>
                              )}
                            </div>
                            <div className="text-xs text-zinc-400">
                              Waktu: {formatDurationIndo(row.durationSecondsUsed)}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tabular font-bold text-sm text-emerald-400 shrink-0">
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
            <div className="rounded-3xl dojo-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    Lencana Pencapaian &amp; Streak Harian
                  </h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Streak aktif:{' '}
                    <strong className="text-amber-400">{gamification.currentStreakDays} hari</strong>{' '}
                    · Rekor terpanjang:{' '}
                    <strong className="text-white">{gamification.bestStreakDays} hari</strong> ·{' '}
                    {gamification.activeToday
                      ? 'Sudah latihan hari ini!'
                      : 'Kerjakan 1 TO hari ini untuk menjaga streak.'}
                  </p>
                </div>
                <span className="px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-white/10 text-xs font-bold text-zinc-200 font-mono-tabular">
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
                          ? 'bg-gradient-to-br from-amber-500/15 to-[#11141D] border-amber-400/50'
                          : 'bg-gradient-to-br from-emerald-500/15 to-[#11141D] border-emerald-500/40'
                        : 'dojo-subcard opacity-60'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        b.earned
                          ? b.tier === 'gold'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-white/5 text-zinc-500'
                      }`}
                    >
                      <BadgeIcon icon={b.icon} />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-bold text-white">{b.title}</div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{b.description}</p>
                      {b.earned && b.earnedDetail && (
                        <div className="text-[11px] font-semibold text-emerald-300">
                          ✓ {b.earnedDetail}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Digital Certificates Showcase */}
            <div className="rounded-3xl dojo-card p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-white">
                  Kartu Kelulusan Digital (&ldquo;Siap JFT-Basic&rdquo;)
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Setiap Step yang lulus (≥ 220/250) menghasilkan kartu kelulusan resmi bertanda tangan Anggi Sensei. Skor ≥ 235 mendapat Predikat Emas!
                </p>
              </div>

              {passedCertificates.length === 0 ? (
                <div className="rounded-2xl dojo-subcard p-6 text-sm text-zinc-400 text-center">
                  Lulus minimal 1 Step (skor ≥ 220/250) untuk membuka Sertifikat Kelulusan Digital Anda.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {passedCertificates.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                        a.score >= 235
                          ? 'bg-gradient-to-br from-amber-500/15 to-[#11141D] border-amber-400/50'
                          : 'dojo-subcard border-white/15'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className={`font-bold ${
                              a.score >= 235 ? 'text-amber-300' : 'text-emerald-300'
                            }`}
                          >
                            {a.score >= 235 ? '★ PREDIKAT EMAS' : '✓ LULUS STANDAR'}
                          </span>
                          <span className="text-zinc-400">
                            {new Date(a.submittedAt).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                        <div className="text-base font-bold text-white">{a.stepTitle}</div>
                        <div className="text-xs text-zinc-300 font-mono-tabular">
                          Skor Terbaik: <strong>{a.score} / {a.maxScore}</strong> ({a.correctCount}/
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
                          className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl dojo-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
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
                          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-white/15 hover:bg-white/10 text-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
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

        {activeTab === 'bunpou' && <RangkumanBunpou />}
      </main>

      {/* Confirm Restart In-Progress Draft Modal */}
      {confirmRestartStep !== null && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md rounded-3xl dojo-card p-6 space-y-4">
            <div className="flex items-start gap-3">
              <RotateCcw className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">
                  Ulangi Step {confirmRestartStep} dari Awal?
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed">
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
                className="min-h-[44px] px-4 py-2 rounded-xl border border-white/15 text-sm font-semibold text-zinc-200 hover:bg-white/5"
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
                className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold"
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
