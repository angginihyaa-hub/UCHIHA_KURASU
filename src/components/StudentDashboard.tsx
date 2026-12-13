import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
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
  Share2,
  Star,
  Trophy,
  Unlock,
  Zap,
} from 'lucide-react';
import type { StudentDashboardResponse } from '../lib/api';
import { downloadCertificatePng, shareCertificateCard } from '../lib/certificate';
import { buildWhatsappUrl, formatDurationIndo } from '../lib/whatsapp';
import type { ExamAttempt, StudentBadge } from '../types/jft';
import { PracticeHubView } from './PracticeHubView';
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

type DashboardTab = 'overview' | 'leaderboard' | 'badges' | 'practice';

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

  const inProgressSteps = useMemo(
    () => steps.filter((s) => Boolean(s.inProgress)),
    [steps],
  );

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

  return (
    <div className="min-h-dvh bg-[#141519] text-[#F3F4F6] flex flex-col">
      {/* Top Bar Contract: 3 zones */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#141519]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            TO UCHIHA
          </span>

          <div className="hidden sm:flex items-center gap-3 text-sm text-zinc-300 truncate">
            <span className="font-medium text-white truncate">{user.fullName}</span>
            <span className="text-zinc-600" aria-hidden="true">
              ·
            </span>
            <span className="text-zinc-400 whitespace-nowrap">@{user.username}</span>
            <span className="text-zinc-600" aria-hidden="true">
              ·
            </span>
            <span className="text-red-400 font-semibold whitespace-nowrap">
              Akses Step {user.unlockedStep}
            </span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-white/15 text-xs font-semibold text-zinc-200 hover:bg-white/5 flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Welcome & Rules Banner */}
        <section className="rounded-2xl bg-[#1C1E24] border border-white/10 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-red-400">
              Dojo Simulasi JFT-Basic · Pengajar: Anggi Sensei
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white [text-wrap:balance]">
              Selamat datang, {user.fullName}
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Setiap tahap simulasi berdurasi <strong className="text-white">60 menit</strong> dengan
              skala penilaian maksimal <strong className="text-white">250</strong>. Progres pengerjaan
              dan seluruh riwayat nilai Anda tersimpan otomatis, dan setiap Step yang terbuka dapat{' '}
              <strong className="text-white">diulang berkali-kali</strong> untuk latihan.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
            <div className="p-3.5 rounded-xl bg-[#141519] border border-white/10 text-center">
              <div className="text-xs text-zinc-400">Streak Harian</div>
              <div className="mt-1 text-lg font-bold text-amber-400 font-mono-tabular inline-flex items-center gap-1 justify-center">
                <Flame className="w-4 h-4" />
                <span>{gamification ? gamification.currentStreakDays : 0}h</span>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#141519] border border-white/10 text-center">
              <div className="text-xs text-zinc-400">Peringkat Kelas</div>
              <div className="mt-1 text-lg font-bold text-emerald-400 font-mono-tabular">
                {gamification?.currentUserRank
                  ? `#${gamification.currentUserRank}/${gamification.totalActiveClassMembers}`
                  : '—'}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#141519] border border-white/10 text-center">
              <div className="text-xs text-zinc-400">Lencana</div>
              <div className="mt-1 text-lg font-bold text-red-400 font-mono-tabular">
                {earnedBadgesCount}/{totalBadgesCount}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#141519] border border-white/10 text-center">
              <div className="text-xs text-zinc-400">Percobaan</div>
              <div className="mt-1 text-lg font-bold text-white font-mono-tabular">
                {attempts.length}
              </div>
            </div>
          </div>
        </section>

        {/* Dashboard Navigation Tabs */}
        <nav className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {(
            [
              { id: 'overview', label: 'Simulasi & Progres', icon: Play },
              { id: 'leaderboard', label: 'Papan Peringkat', icon: Trophy },
              { id: 'badges', label: `Lencana & Sertifikat (${earnedBadgesCount})`, icon: Award },
              { id: 'practice', label: 'Latihan Ringan & Flashcard', icon: Zap },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                  active
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-[#1C1E24] border border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {error && (
          <div className="p-4 rounded-xl bg-red-950/60 border border-red-500/40 text-sm text-red-200 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {activeTab === 'overview' && (
          <>
            {/* Quick Practice Shortcut Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => openPracticeTab('wrong')}
                className="p-4 rounded-2xl bg-[#1C1E24] hover:bg-[#23262E] border border-white/10 text-left flex items-center justify-between gap-3 transition-colors"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-white inline-flex items-center gap-1.5">
                    <RotateCcw className="w-4 h-4 text-red-400" />
                    <span>Latihan Soal yang Pernah Salah</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Ulangi khusus soal keliru tanpa timer 60 menit untuk kejar nilai ≥ 220.
                  </p>
                </div>
                <span className="text-xs font-semibold text-red-400 shrink-0">Buka →</span>
              </button>

              <button
                type="button"
                onClick={() => openPracticeTab('flashcards')}
                className="p-4 rounded-2xl bg-[#1C1E24] hover:bg-[#23262E] border border-white/10 text-left flex items-center justify-between gap-3 transition-colors"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-white inline-flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <span>Flashcard & Kuis Kilat 5 Menit</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Pemanasan kosakata, kanji & percakapan santai dari HP Anda.
                  </p>
                </div>
                <span className="text-xs font-semibold text-amber-400 shrink-0">Mulai →</span>
              </button>
            </section>

            {/* Active Exam Resume Notice with Saved Progress */}
        {activeExam && (
          <section className="rounded-2xl bg-[#241619] border border-red-500/40 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-red-300 text-xs font-semibold">
                <Clock className="w-4 h-4" />
                <span>Progres Ujian Sedang Berjalan · Tersimpan Otomatis</span>
              </div>
              <h2 className="text-lg font-bold text-white">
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
                  className="h-full bg-emerald-400 transition-all"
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
                . Anda bisa melanjutkan dari soal terakhir atau mengulang dari awal.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onStartStep(activeExam.stepNumber)}
                disabled={startingStep !== null}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white font-semibold text-sm flex items-center justify-center gap-2"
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

        {/* Steps / Packages Grid */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-white">Daftar Step Simulasi JFT-Basic</h2>
            <span className="text-xs text-zinc-400">
              Step 1–30 berjenjang (≥ 220) · <strong className="text-amber-300">Step 31–36 Krusial terbuka untuk semua</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {steps.map((step) => {
              const isCrucialOpen = step.stepNumber >= 31 && step.stepNumber <= 36;
              const isLocked = !step.unlocked;
              const draft = step.inProgress;
              const hasDraft = Boolean(draft);
              const needRetake = !isLocked && step.bestScore !== null && !step.passed;
              const draftPct =
                draft && draft.totalQuestions > 0
                  ? Math.min(100, Math.round((draft.answeredCount / draft.totalQuestions) * 100))
                  : 0;

              return (
                <div
                  key={step.stepNumber}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-5 transition-colors ${
                    isLocked
                      ? 'bg-[#17191E] border-white/5 opacity-80'
                      : hasDraft
                        ? 'bg-[#1F1A1D] border-red-500/40'
                        : isCrucialOpen
                          ? 'bg-[#221D18] border-amber-500/45'
                          : 'bg-[#1C1E24] border-white/15'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-zinc-300">
                        Step {step.stepNumber} · {step.questionCount} Soal · {step.durationMinutes} Menit
                      </span>
                      {isLocked ? (
                        <span className="inline-flex items-center gap-1 text-zinc-400 font-semibold">
                          <Lock className="w-3.5 h-3.5" />
                          Terkunci
                        </span>
                      ) : hasDraft ? (
                        <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                          <Clock className="w-3.5 h-3.5" />
                          Sedang Dikerjakan
                        </span>
                      ) : step.passed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Lulus
                        </span>
                      ) : isCrucialOpen ? (
                        <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                          <Star className="w-3.5 h-3.5" />
                          Krusial · Terbuka
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-400 font-semibold">
                          <Unlock className="w-3.5 h-3.5" />
                          Terbuka
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-white leading-snug">{step.title}</h3>
                      <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">{step.subtitle}</p>
                    </div>

                    {draft && (
                      <div className="pt-2.5 border-t border-white/10 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-amber-200 font-medium">
                            Progres: {draft.answeredCount}/{draft.totalQuestions} soal (Soal #{draft.currentIndex + 1})
                          </span>
                          <span className="font-mono-tabular text-red-300 font-semibold">
                            {formatMmSs(draft.remainingSeconds)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-emerald-400"
                            style={{ width: `${draftPct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {step.attemptCount > 0 && step.bestScore !== null && (
                      <div className="pt-2 border-t border-white/10 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-400">
                            Skor Terbaik ({step.attemptCount}x percobaan)
                          </span>
                          <span
                            className={`font-bold font-mono-tabular ${
                              step.passed ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {step.bestScore} / {step.maxScore}
                          </span>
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

                  <div className="space-y-2">
                    {isLocked ? (
                      <div className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#141519] border border-white/10 text-xs text-zinc-400 flex items-center justify-center gap-2 text-center">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>Lulus Step {step.stepNumber - 1} (≥ 220) untuk membuka</span>
                      </div>
                    ) : step.questionCount === 0 ? (
                      <div className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#141519] border border-white/10 text-xs text-zinc-400 flex items-center justify-center text-center">
                        Soal belum diunggah Anggi Sensei
                      </div>
                    ) : hasDraft ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={startingStep !== null}
                          onClick={() => onStartStep(step.stepNumber)}
                          className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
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
                        className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                          needRetake
                            ? 'bg-amber-600 hover:bg-amber-700 text-white'
                            : 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
                        } disabled:opacity-60`}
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
        </section>

        {/* Saved In-Progress & Completed Attempt History */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-white">Riwayat Progres & Hasil Simulasi Anda</h2>
            <span className="text-xs text-zinc-400 font-mono-tabular">
              {inProgressSteps.length > 0 && `${inProgressSteps.length} sedang dikerjakan · `}
              {attempts.length} selesai
            </span>
          </div>

          {inProgressSteps.length === 0 && attempts.length === 0 ? (
            <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-6 text-sm text-zinc-400">
              Belum ada progres atau riwayat latihan. Pilih Step 1 di atas untuk mulai mengerjakan
              simulasi JFT-Basic pertama Anda.
            </div>
          ) : (
            <div className="rounded-2xl bg-[#1C1E24] border border-white/10 divide-y divide-white/10 overflow-hidden">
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
                        <span>
                          Disimpan {new Date(draft.updatedAt).toLocaleString('id-ID')}
                        </span>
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
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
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
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02]"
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
                        <span className="text-lg font-bold font-mono-tabular text-white">
                          {attempt.score} / {attempt.maxScore}
                        </span>
                        <span className="text-xs text-zinc-400 font-mono-tabular">
                          ({attempt.correctCount}/{attempt.totalQuestions} benar)
                        </span>
                        {attempt.passed ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                            <Award className="w-4 h-4" />
                            LULUS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400">
                            <AlertTriangle className="w-4 h-4" />
                            TIDAK LULUS / WAJIB MENGULANG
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
                          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-600/90 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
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
                          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-amber-500/40 text-amber-300 hover:bg-amber-950/40 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Sertifikat</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onViewAttempt(attempt)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Lihat Evaluasi
                      </button>
                      <a
                        href={buildWhatsappUrl(attempt)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/50 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap"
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
          <section className="space-y-6">
            {/* Overall Class Leaderboard */}
            <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <h2 className="text-lg font-bold text-white">
                    Papan Peringkat Kelas (Progres Step & Rata-rata Skor)
                  </h2>
                </div>
                <span className="text-xs text-zinc-400">
                  Posisi Anda:{' '}
                  <strong className="text-emerald-400 font-mono-tabular">
                    {gamification.currentUserRank
                      ? `#${gamification.currentUserRank} dari ${gamification.totalActiveClassMembers} siswa`
                      : 'Belum ada'}
                  </strong>
                </span>
              </div>

              <div className="divide-y divide-white/10 rounded-xl bg-[#141519] border border-white/10 overflow-hidden">
                {gamification.classLeaderboard.length === 0 ? (
                  <div className="p-6 text-sm text-zinc-400 text-center">
                    Belum ada data peringkat kelas.
                  </div>
                ) : (
                  gamification.classLeaderboard.map((entry) => (
                    <div
                      key={entry.username}
                      className={`px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
                        entry.isCurrentUser ? 'bg-red-950/40 border-l-4 border-l-red-500' : ''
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
            <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-bold text-white">
                  Top 10 Nilai Tertinggi Per Step
                </h3>
                <select
                  value={leaderboardStep}
                  onChange={(e) => setLeaderboardStep(Number(e.target.value))}
                  aria-label="Pilih Step papan peringkat"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#141519] border border-white/15 text-xs text-zinc-200"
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
                    <div className="rounded-xl bg-[#141519] border border-white/10 p-6 text-sm text-zinc-400 text-center">
                      Belum ada nilai masuk untuk Step {leaderboardStep}.
                    </div>
                  );
                }
                return (
                  <div className="divide-y divide-white/10 rounded-xl bg-[#141519] border border-white/10 overflow-hidden">
                    {list.map((row) => (
                      <div
                        key={`${leaderboardStep}-${row.username}`}
                        className={`px-4 py-3 flex items-center justify-between gap-3 ${
                          row.isCurrentUser ? 'bg-red-950/40 border-l-4 border-l-red-500' : ''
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
          <section className="space-y-6">
            {/* Streak & Achievement Badges */}
            <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Lencana Pencapaian & Streak Harian
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Streak aktif:{' '}
                    <strong className="text-amber-400">
                      {gamification.currentStreakDays} hari
                    </strong>{' '}
                    · Rekor terpanjang:{' '}
                    <strong className="text-white">{gamification.bestStreakDays} hari</strong> ·{' '}
                    {gamification.activeToday
                      ? 'Sudah latihan hari ini!'
                      : 'Kerjakan 1 TO hari ini untuk menjaga streak.'}
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-zinc-200 font-mono-tabular">
                  {earnedBadgesCount} / {totalBadgesCount} Terbuka
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {gamification.badges.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-xl border p-4 flex items-start gap-3 ${
                      b.earned
                        ? b.tier === 'gold'
                          ? 'bg-amber-950/30 border-amber-400/50'
                          : 'bg-[#17221E] border-emerald-500/40'
                        : 'bg-[#141519] border-white/10 opacity-60'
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
            <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Kartu Kelulusan Digital ("Siap JFT-Basic")
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Setiap Step yang lulus (≥ 220/250) menghasilkan kartu kelulusan resmi bertanda tangan Anggi Sensei. Skor ≥ 235 mendapat Predikat Emas!
                </p>
              </div>

              {passedCertificates.length === 0 ? (
                <div className="rounded-xl bg-[#141519] border border-white/10 p-6 text-sm text-zinc-400 text-center">
                  Lulus minimal 1 Step (skor ≥ 220/250) untuk membuka Sertifikat Kelulusan Digital Anda.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {passedCertificates.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                        a.score >= 235
                          ? 'bg-amber-950/25 border-amber-400/50'
                          : 'bg-[#141519] border-white/15'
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
                          className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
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
      </main>

      {/* Confirm Restart In-Progress Draft Modal */}
      {confirmRestartStep !== null && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md rounded-2xl bg-[#1C1E24] border border-white/15 p-6 space-y-4">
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
