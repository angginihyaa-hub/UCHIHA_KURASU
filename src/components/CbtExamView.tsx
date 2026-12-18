import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid,
  Moon,
  RotateCcw,
  Send,
  Sun,
  X,
  ZoomIn,
} from 'lucide-react';
import { api, ApiError, type ExamStartResponse } from '../lib/api';
import { SECTION_LABELS, type ExamAttempt } from '../types/jft';
import { useAppTheme } from '../utils/theme';
import { AudioPlayer } from './AudioPlayer';
import { HighlightedJapaneseText } from './HighlightedJapaneseText';

interface CbtExamViewProps {
  examSession: ExamStartResponse;
  studentName: string;
  onFinished: (attempt: ExamAttempt, unlockedStep: number) => void;
  onExitToDashboard: () => void;
  onRestartStep: (stepNumber: number) => Promise<void> | void;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const DRAFT_STORAGE_PREFIX = 'to_uchiha_exam_draft_';

function readLocalDraft(attemptId: string): {
  answers: Record<string, number>;
  flagged: string[];
  audioPlayCounts: Record<string, number>;
  currentIndex: number;
} | null {
  try {
    const raw = window.localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${attemptId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      flagged: Array.isArray(parsed.flagged) ? parsed.flagged : [],
      audioPlayCounts:
        parsed.audioPlayCounts && typeof parsed.audioPlayCounts === 'object'
          ? parsed.audioPlayCounts
          : {},
      currentIndex: typeof parsed.currentIndex === 'number' ? parsed.currentIndex : 0,
    };
  } catch {
    return null;
  }
}

function writeLocalDraft(
  attemptId: string,
  draft: {
    answers: Record<string, number>;
    flagged: string[];
    audioPlayCounts: Record<string, number>;
    currentIndex: number;
  },
): void {
  try {
    window.localStorage.setItem(`${DRAFT_STORAGE_PREFIX}${attemptId}`, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

function clearLocalDraft(attemptId: string): void {
  try {
    window.localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${attemptId}`);
  } catch {
    // Ignore storage errors
  }
}

export const CbtExamView: React.FC<CbtExamViewProps> = ({
  examSession,
  studentName,
  onFinished,
  onExitToDashboard,
  onRestartStep,
}) => {
  const questions = Array.isArray(examSession.questions) ? examSession.questions : [];
  const clampIndex = useCallback(
    (idx: number) => Math.min(Math.max(0, Math.floor(idx || 0)), Math.max(0, questions.length - 1)),
    [questions.length],
  );

  const initialDraft = useMemo(() => {
    const local = readLocalDraft(examSession.attemptId);
    const serverAnswers = examSession.answers || {};
    const mergedAnswers =
      local && Object.keys(local.answers).length > Object.keys(serverAnswers).length
        ? { ...serverAnswers, ...local.answers }
        : serverAnswers;
    const mergedFlagged =
      local && local.flagged.length > (examSession.flagged || []).length
        ? local.flagged
        : examSession.flagged || [];
    const mergedAudio = { ...(local?.audioPlayCounts || {}), ...(examSession.audioPlayCounts || {}) };
    const startIdx =
      typeof examSession.currentIndex === 'number' && examSession.currentIndex > 0
        ? examSession.currentIndex
        : local?.currentIndex || 0;
    return {
      answers: mergedAnswers,
      flagged: mergedFlagged,
      audioPlayCounts: mergedAudio,
      currentIndex: clampIndex(startIdx),
    };
    // Only recompute when switching attemptId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examSession.attemptId]);

  const [currentIndex, setCurrentIndex] = useState(initialDraft.currentIndex);
  const [answers, setAnswers] = useState<Record<string, number>>(initialDraft.answers);
  const [flagged, setFlagged] = useState<string[]>(initialDraft.flagged);
  const [audioPlayCounts, setAudioPlayCounts] = useState<Record<string, number>>(
    initialDraft.audioPlayCounts,
  );

  const [remainingSeconds, setRemainingSeconds] = useState<number>(examSession.remainingSeconds);
  const [submitting, setSubmitting] = useState(false);
  const [savingExit, setSavingExit] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showRestartModal, setShowRestartModal] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const { isDark, toggleTheme } = useAppTheme();

  const hasAutoSubmittedRef = useRef(false);
  const submittingRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);
  const inFlightSyncRef = useRef(false);
  const pendingSyncRef = useRef(false);
  const answersRef = useRef(answers);
  const flaggedRef = useRef(flagged);
  const audioCountsRef = useRef(audioPlayCounts);
  const currentIndexRef = useRef(currentIndex);
  answersRef.current = answers;
  flaggedRef.current = flagged;
  audioCountsRef.current = audioPlayCounts;
  currentIndexRef.current = currentIndex;

  // Reset local state cleanly whenever a brand new attemptId starts (e.g., after Ulangi dari Awal)
  useEffect(() => {
    hasAutoSubmittedRef.current = false;
    submittingRef.current = false;
    setSubmitting(false);
    setRestarting(false);
    setShowConfirmModal(false);
    setShowRestartModal(false);
    setCurrentIndex(initialDraft.currentIndex);
    setAnswers(initialDraft.answers);
    setFlagged(initialDraft.flagged);
    setAudioPlayCounts(initialDraft.audioPlayCounts);
    setRemainingSeconds(examSession.remainingSeconds);
  }, [examSession.attemptId, examSession.remainingSeconds, initialDraft]);

  const currentQuestion = questions[currentIndex];
  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);

  const performSubmit = useCallback(
    async (isAuto: boolean) => {
      if (submittingRef.current || submitting || hasAutoSubmittedRef.current) return;
      submittingRef.current = true;
      if (isAuto) hasAutoSubmittedRef.current = true;
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      setSubmitting(true);
      setShowConfirmModal(false);
      try {
        const res = await api.submitExam(answersRef.current, isAuto);
        clearLocalDraft(examSession.attemptId);
        onFinished(res.attempt, res.unlockedStep);
      } catch (err) {
        if (isAuto && err instanceof ApiError && err.status === 404) {
          onExitToDashboard();
          return;
        }
        hasAutoSubmittedRef.current = false;
        submittingRef.current = false;
        setSyncError(err instanceof ApiError ? err.message : 'Gagal mengirim jawaban. Coba lagi.');
        setSubmitting(false);
      }
    },
    [
      examSession.attemptId,
      onExitToDashboard,
      onFinished,
      submitting,
    ],
  );

  // Strict 60-minute countdown timer tied to server expiresAtMs + auto-submit at 00:00
  useEffect(() => {
    const tick = () => {
      const secs = Math.max(0, Math.floor((examSession.expiresAtMs - Date.now()) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0 && !hasAutoSubmittedRef.current) {
        performSubmit(true);
      }
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [examSession.expiresAtMs, performSubmit]);

  // Heartbeat every 30s (only while tab is visible) to catch Admin Kick or server expiration without burning quota
  useEffect(() => {
    const hb = window.setInterval(async () => {
      if (submittingRef.current || hasAutoSubmittedRef.current || document.visibilityState === 'hidden') {
        return;
      }
      try {
        const res = await api.heartbeatExam();
        if (res.expired && res.attempt && !hasAutoSubmittedRef.current) {
          hasAutoSubmittedRef.current = true;
          clearLocalDraft(examSession.attemptId);
          onFinished(res.attempt, res.attempt.passed ? res.attempt.stepNumber + 1 : res.attempt.stepNumber);
        }
      } catch {
        // Kick error is handled globally via api.ts onKickedHandler
      }
    }, 30000);
    return () => window.clearInterval(hb);
  }, [examSession.attemptId, onFinished]);

  // Coalesced server sync + instant localStorage backup to prevent request storms and UI lag
  const executeServerSync = useCallback(
    async (keepalive = false) => {
      if (submittingRef.current || hasAutoSubmittedRef.current) return;
      if (inFlightSyncRef.current && !keepalive) {
        pendingSyncRef.current = true;
        return;
      }
      inFlightSyncRef.current = true;
      try {
        setSyncError(null);
        const res = await api.syncExam(
          {
            answers: answersRef.current,
            flagged: flaggedRef.current,
            audioPlayCounts: audioCountsRef.current,
            currentIndex: currentIndexRef.current,
          },
          { keepalive },
        );
        if (res.expired && res.attempt && !hasAutoSubmittedRef.current) {
          hasAutoSubmittedRef.current = true;
          clearLocalDraft(examSession.attemptId);
          onFinished(res.attempt, res.attempt.passed ? res.attempt.stepNumber + 1 : res.attempt.stepNumber);
        }
      } catch (err) {
        if (err instanceof ApiError && !err.kicked && err.status !== 404) {
          setSyncError('Koneksi sempat terganggu, jawaban tersimpan di perangkat & akan disinkronkan ulang.');
        }
      } finally {
        inFlightSyncRef.current = false;
        if (pendingSyncRef.current && !submittingRef.current) {
          pendingSyncRef.current = false;
          void executeServerSync(false);
        }
      }
    },
    [examSession.attemptId, onFinished],
  );

  const syncNow = useCallback(
    async (
      nextAnswers: Record<string, number>,
      nextFlagged: string[],
      nextAudioCounts: Record<string, number>,
      nextIndex: number = currentIndexRef.current,
      keepalive = false,
    ) => {
      writeLocalDraft(examSession.attemptId, {
        answers: nextAnswers,
        flagged: nextFlagged,
        audioPlayCounts: nextAudioCounts,
        currentIndex: nextIndex,
      });
      if (keepalive) {
        if (syncTimerRef.current) {
          window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = null;
        }
        await executeServerSync(true);
        return;
      }
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        void executeServerSync(false);
      }, 450);
    },
    [examSession.attemptId, executeServerSync],
  );

  // Persist currentIndex lightly on question navigation so student resumes at exact question
  useEffect(() => {
    writeLocalDraft(examSession.attemptId, {
      answers: answersRef.current,
      flagged: flaggedRef.current,
      audioPlayCounts: audioCountsRef.current,
      currentIndex,
    });
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      void executeServerSync(false);
    }, 650);
    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [currentIndex, examSession.attemptId, executeServerSync]);

  // Flush progress reliably when user switches apps or closes browser tab on iOS/Android
  useEffect(() => {
    const flushProgress = () => {
      if (hasAutoSubmittedRef.current) return;
      syncNow(
        answersRef.current,
        flaggedRef.current,
        audioCountsRef.current,
        currentIndexRef.current,
        true,
      );
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushProgress();
    };
    window.addEventListener('pagehide', flushProgress);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushProgress);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [syncNow]);

  const handleSaveAndExit = async () => {
    if (savingExit || submitting) return;
    setSavingExit(true);
    try {
      await syncNow(
        answersRef.current,
        flaggedRef.current,
        audioCountsRef.current,
        currentIndexRef.current,
      );
    } finally {
      setSavingExit(false);
      onExitToDashboard();
    }
  };

  const handleConfirmRestart = async () => {
    if (restarting || submitting) return;
    setRestarting(true);
    clearLocalDraft(examSession.attemptId);
    try {
      await onRestartStep(examSession.step.stepNumber);
      setShowRestartModal(false);
    } finally {
      setRestarting(false);
    }
  };

  const selectOption = (optionIndex: number) => {
    if (!currentQuestion || submitting) return;
    const nextAnswers = { ...answers, [currentQuestion.id]: optionIndex };
    setAnswers(nextAnswers);
    syncNow(nextAnswers, flagged, audioPlayCounts, currentIndex);
  };

  const toggleFlag = () => {
    if (!currentQuestion || submitting) return;
    const exists = flagged.includes(currentQuestion.id);
    const nextFlagged = exists
      ? flagged.filter((id) => id !== currentQuestion.id)
      : [...flagged, currentQuestion.id];
    setFlagged(nextFlagged);
    syncNow(answers, nextFlagged, audioPlayCounts, currentIndex);
  };

  const incrementAudioPlay = () => {
    if (!currentQuestion) return;
    const nextCounts = {
      ...audioPlayCounts,
      [currentQuestion.id]: (audioPlayCounts[currentQuestion.id] || 0) + 1,
    };
    setAudioPlayCounts(nextCounts);
    syncNow(answers, flagged, nextCounts, currentIndex);
  };

  if (!currentQuestion) {
    return (
      <div className="bento-shell flex flex-col items-center justify-center p-6">
        <div className="bento-card p-6 text-center space-y-4 max-w-xs w-full">
          <p className="text-sm text-[#64748B] dark:text-zinc-400">Soal tidak tersedia.</p>
          <button
            type="button"
            onClick={onExitToDashboard}
            className="bento-cta w-full min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold"
          >
            Kembali ke Dashboard
          </button>
        </div>
      </div>
    );
  }

  const isLowTime = remainingSeconds <= 300;
  const isFlagged = flagged.includes(currentQuestion.id);
  const selectedOpt = answers[currentQuestion.id];
  const sectionMeta = SECTION_LABELS[currentQuestion.section];
  const answeredPct =
    questions.length > 0 ? Math.min(100, Math.round((answeredCount / questions.length) * 100)) : 0;

  return (
    <div className="bento-shell flex flex-col min-h-dvh">
      {/* Sticky Distraction-Free CBT Top Bar */}
      <header className="sticky top-0 z-30 bento-header">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Exit Control + Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleSaveAndExit}
              disabled={savingExit || submitting}
              title="Simpan progres dan kembali ke Dashboard"
              aria-label="Simpan dan keluar ke Dashboard"
              className="w-9 h-9 sm:w-auto sm:px-3 rounded-xl bg-white dark:bg-[#1A1F2E] hover:bg-[#F5F5F4] dark:hover:bg-white/10 border border-[#E5E5E2] dark:border-white/12 text-[#1E2238] dark:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{savingExit ? 'Menyimpan...' : 'Simpan & Keluar'}</span>
            </button>

            <div className="min-w-0 leading-tight">
              <div className="text-xs sm:text-sm font-extrabold text-[#1E2238] dark:text-white tracking-tight truncate">
                TO UCHIHA · CBT SIMULASI
              </div>
              <div className="text-[11px] text-[#64748B] dark:text-zinc-400 truncate font-mono-tabular">
                STEP {examSession.step.stepNumber} · {studentName}
              </div>
            </div>
          </div>

          {/* Timer + Question Counter + Flag Toggle + Theme Toggle + Finish */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* JetBrains Mono Countdown Timer */}
            <div
              className={`px-2.5 sm:px-3 py-1.5 rounded-full border flex items-center gap-1.5 font-mono-tabular text-xs sm:text-sm font-extrabold transition-colors ${
                isLowTime
                  ? 'bg-[#FEF2F2] dark:bg-red-950/80 border-[#FF4F38] text-[#FF4F38] dark:text-red-300 animate-pulse'
                  : 'bg-[#EEF2FF] dark:bg-[#6366F1]/20 border-[#E0E7FF] dark:border-[#6366F1]/35 text-[#1E2238] dark:text-white'
              }`}
            >
              <Clock className={`w-3.5 h-3.5 ${isLowTime ? 'text-[#FF4F38]' : 'text-[#6366F1] dark:text-indigo-300'}`} />
              <span>{formatCountdown(remainingSeconds)}</span>
            </div>

            {/* Question Counter & Mobile Grid Drawer Trigger */}
            <button
              type="button"
              onClick={() => setShowMobileNav(true)}
              aria-label="Lihat daftar nomor soal"
              className="lg:hidden min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1 font-mono-tabular"
            >
              <Grid className="w-3.5 h-3.5 text-[#6366F1] dark:text-indigo-300" />
              <span>
                {currentIndex + 1}/{questions.length}
              </span>
            </button>

            <span className="hidden lg:inline-flex items-center px-3 py-1.5 rounded-full bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white font-mono-tabular">
              Soal {currentIndex + 1} / {questions.length}
            </span>

            {/* Sticky Flag / Bookmark Toggle */}
            <button
              type="button"
              onClick={toggleFlag}
              aria-pressed={isFlagged}
              aria-label={isFlagged ? 'Hapus tanda soal' : 'Tandai soal'}
              title={isFlagged ? 'Soal ditandai ragu-ragu' : 'Tandai soal ini'}
              className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center transition-colors ${
                isFlagged
                  ? 'bg-[#FEF3C7] dark:bg-amber-500/20 border-[#F59E0B] text-[#B45309] dark:text-amber-300'
                  : 'bg-white dark:bg-[#1A1F2E] hover:bg-[#FAFAF9] dark:hover:bg-white/10 border-[#E5E5E2] dark:border-white/12 text-[#64748B] dark:text-zinc-300'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isFlagged ? 'fill-[#F59E0B] text-[#F59E0B]' : ''}`} />
            </button>

            {/* Theme Toggle (Mode Gelap / Mode Terang) */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              title={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
              className="w-9 h-9 rounded-xl border bg-white dark:bg-[#1A1F2E] hover:bg-[#FAFAF9] dark:hover:bg-white/10 border-[#E5E5E2] dark:border-white/12 text-[#64748B] dark:text-amber-300 inline-flex items-center justify-center transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Submit Trigger */}
            <button
              type="button"
              onClick={() => setShowConfirmModal(true)}
              disabled={submitting}
              className="min-h-[36px] px-3 sm:px-3.5 rounded-xl bg-[#1E2238] dark:bg-[#FF4F38] hover:bg-[#2B3150] dark:hover:bg-[#F0422B] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Selesai</span>
            </button>
          </div>
        </div>

        {/* Thin Live Completion Progress Bar */}
        <div className="w-full h-1 bg-[#E5E5E2]/70 dark:bg-white/10">
          <div
            className="h-full bg-[#6366F1] transition-all duration-300"
            style={{ width: `${answeredPct}%` }}
          />
        </div>
      </header>

      {syncError && (
        <div className="bg-[#FFFBEB] dark:bg-amber-950/60 border-b border-[#FCD34D] dark:border-amber-500/40 px-4 py-2 text-xs font-medium text-[#B45309] dark:text-amber-200 text-center">
          {syncError}
        </div>
      )}

      {/* Main CBT Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Editorial Question Card */}
        <section className="lg:col-span-8 xl:col-span-9 space-y-4">
          <div className="bento-card overflow-hidden">
            {/* Section & Question Meta Strip */}
            <div className="px-5 sm:px-7 py-3.5 bg-[#FAFAF9] dark:bg-[#1A1F2E] border-b border-[#E5E5E2] dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FEF3C7] dark:bg-amber-500/15 border border-[#FDE68A] dark:border-amber-400/30 text-[11px] sm:text-xs font-bold text-[#B45309] dark:text-amber-300">
                <span className="font-jp">{sectionMeta.jp}</span>
                <span aria-hidden="true">·</span>
                <span>JFT-Basic A2</span>
              </div>

              <div className="flex items-center gap-2.5 text-xs font-mono-tabular text-[#64748B] dark:text-zinc-400">
                <span>
                  Soal <strong className="text-[#1E2238] dark:text-white">{currentIndex + 1}</strong> / {questions.length}
                </span>
                {isFlagged && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300 font-sans font-bold text-[11px]">
                    <Flag className="w-3 h-3" />
                    Ditandai
                  </span>
                )}
              </div>
            </div>

            {/* Question Body */}
            <div className="p-5 sm:p-7 space-y-6">
              {/* Chokai Audio Card (MP3 URL / tts-demo) */}
              {currentQuestion.audioUrl && (
                <AudioPlayer
                  audioUrl={currentQuestion.audioUrl}
                  audioScriptJp={currentQuestion.audioScriptJp}
                  playCount={audioPlayCounts[currentQuestion.id] || 0}
                  maxPlays={currentQuestion.maxAudioPlays}
                  onPlayIncrement={incrementAudioPlay}
                />
              )}

              {/* High-Sharpness Photo / Image */}
              {currentQuestion.imageUrl && (
                <div className="relative rounded-2xl overflow-hidden border border-[#E5E5E2] dark:border-white/12 bg-[#FAFAF9] dark:bg-[#0B0D13]">
                  <img
                    src={currentQuestion.imageUrl}
                    alt={`Gambar soal nomor ${currentIndex + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[440px] object-contain mx-auto bg-[#FAFAF9] dark:bg-[#0B0D13]"
                  />
                  <button
                    type="button"
                    onClick={() => setZoomImageUrl(currentQuestion.imageUrl || null)}
                    className="absolute bottom-3 right-3 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1E2238]/85 hover:bg-[#1E2238] text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-xs transition-colors"
                  >
                    <ZoomIn className="w-4 h-4" />
                    <span>Perbesar Foto</span>
                  </button>
                </div>
              )}

              {/* Japanese Question Prompt */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                  Pertanyaan {currentIndex + 1}
                </div>
                <p className="font-jp text-lg sm:text-xl font-medium text-[#1E2238] dark:text-white whitespace-pre-line leading-[1.9]">
                  <HighlightedJapaneseText
                    text={currentQuestion.promptJp}
                    highlightTargets={currentQuestion.highlightTargets}
                    darkSurface={isDark}
                  />
                </p>
              </div>

              {/* Multi-choice A–D Cards (hairline borders, circular badges, #6366F1 selected state) */}
              {currentQuestion.optionImages?.some(Boolean) ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3 pt-1">
                  {currentQuestion.options.map((opt, idx) => {
                    const letter = ['A', 'B', 'C', 'D'][idx];
                    const optImg = currentQuestion.optionImages?.[idx];
                    const isSelected = selectedOpt === idx;
                    return (
                      <div
                        key={idx}
                        role="button"
                        tabIndex={0}
                        onClick={() => selectOption(idx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            selectOption(idx);
                          }
                        }}
                        className={`relative rounded-2xl border p-3.5 flex flex-col gap-3 cursor-pointer transition-all active:scale-[0.995] ${
                          isSelected
                            ? 'bg-[#EEF2FF]/70 dark:bg-[#6366F1]/20 border-[#6366F1] ring-2 ring-[#6366F1]/20 text-[#1E2238] dark:text-white'
                            : 'bg-white dark:bg-[#1A1F2E] border-[#E5E5E2] dark:border-white/12 hover:border-[#C7C7C0] dark:hover:border-white/25 hover:bg-[#FAFAF9] dark:hover:bg-white/[0.06] text-[#1E2238] dark:text-zinc-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`w-8 h-8 rounded-full text-xs font-extrabold font-mono-tabular flex items-center justify-center shrink-0 border transition-colors ${
                              isSelected
                                ? 'bg-[#6366F1] border-[#6366F1] text-white'
                                : 'bg-[#F5F5F4] dark:bg-white/10 border-[#E5E5E2] dark:border-white/15 text-[#1E2238] dark:text-zinc-200'
                            }`}
                          >
                            {letter}
                          </span>
                          {optImg && (
                            <button
                              type="button"
                              aria-label={`Perbesar gambar pilihan ${letter}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setZoomImageUrl(optImg);
                              }}
                              className="min-h-[32px] min-w-[32px] px-2 rounded-lg bg-[#FAFAF9] dark:bg-white/10 hover:bg-[#F5F5F4] dark:hover:bg-white/20 border border-[#E5E5E2] dark:border-white/12 text-[#64748B] dark:text-zinc-300 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {optImg ? (
                          <>
                            <div className="w-full h-36 rounded-xl overflow-hidden border border-[#E5E5E2] dark:border-white/10 bg-white flex items-center justify-center p-1">
                              <img
                                src={optImg}
                                alt={opt || `Pilihan ${letter}`}
                                referrerPolicy="no-referrer"
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                            {opt && (
                              <span className="font-jp text-sm leading-snug font-medium text-center text-[#1E2238] dark:text-zinc-100">
                                {opt}
                              </span>
                            )}
                          </>
                        ) : (
                          opt && (
                            <div className="w-full min-h-[144px] flex-1 rounded-xl border border-[#E5E5E2] dark:border-white/10 bg-[#FAFAF9] dark:bg-[#131722] px-3 py-4 flex items-center justify-center">
                              <span className="font-jp text-base leading-relaxed font-medium text-center text-[#1E2238] dark:text-zinc-100">
                                {opt}
                              </span>
                            </div>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  {currentQuestion.options.map((opt, idx) => {
                    const letter = ['A', 'B', 'C', 'D'][idx];
                    const isSelected = selectedOpt === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => selectOption(idx)}
                        className={`w-full min-h-[58px] px-4 py-3.5 rounded-2xl border text-left flex items-center gap-3.5 transition-all active:scale-[0.995] ${
                          isSelected
                            ? 'bg-[#EEF2FF]/70 dark:bg-[#6366F1]/20 border-[#6366F1] ring-2 ring-[#6366F1]/20 text-[#1E2238] dark:text-white'
                            : 'bg-white dark:bg-[#1A1F2E] border-[#E5E5E2] dark:border-white/12 hover:border-[#C7C7C0] dark:hover:border-white/25 hover:bg-[#FAFAF9] dark:hover:bg-white/[0.06] text-[#1E2238] dark:text-zinc-100'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-full text-xs font-extrabold font-mono-tabular flex items-center justify-center shrink-0 border transition-colors ${
                            isSelected
                              ? 'bg-[#6366F1] border-[#6366F1] text-white'
                              : 'bg-[#F5F5F4] dark:bg-white/10 border-[#E5E5E2] dark:border-white/15 text-[#1E2238] dark:text-zinc-200'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="font-jp text-base sm:text-[17px] leading-relaxed font-medium text-[#1E2238] dark:text-zinc-100">
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Desktop Sidebar Question Navigator */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 bento-card p-5 space-y-5 sticky top-20">
          <div className="space-y-1">
            <h2 className="text-sm font-extrabold text-[#1E2238] dark:text-white">Navigasi Nomor Soal</h2>
            <p className="text-xs text-[#64748B] dark:text-zinc-400 font-mono-tabular">
              Terjawab {answeredCount} dari {questions.length} soal ({answeredPct}%)
            </p>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = typeof answers[q.id] === 'number';
              const isQFlagged = flagged.includes(q.id);

              let cls =
                'bg-[#FAFAF9] dark:bg-[#1A1F2E] border-[#E5E5E2] dark:border-white/12 text-[#64748B] dark:text-zinc-300 hover:border-[#1E2238] dark:hover:border-white/35';
              if (isQFlagged) {
                cls =
                  'bg-[#FEF3C7] dark:bg-amber-500/20 border-[#F59E0B] text-[#B45309] dark:text-amber-200';
              } else if (isAnswered) {
                cls =
                  'bg-[#ECFDF5] dark:bg-emerald-500/20 border-[#10B981]/60 text-[#059669] dark:text-emerald-200';
              }
              if (isCurrent) {
                cls += ' ring-2 ring-[#6366F1] border-[#6366F1]';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`min-h-[40px] rounded-xl border text-xs font-bold font-mono-tabular transition-all ${cls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#E5E5E2] dark:border-white/10 space-y-2 text-xs text-[#64748B] dark:text-zinc-400">
            <div className="flex items-center justify-between">
              <span>Sudah dijawab</span>
              <span className="font-mono-tabular text-[#10B981] font-bold">{answeredCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Ditandai ragu</span>
              <span className="font-mono-tabular text-[#F59E0B] font-bold">{flagged.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Belum dijawab</span>
              <span className="font-mono-tabular text-[#1E2238] dark:text-white font-bold">
                {questions.length - answeredCount}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowConfirmModal(true)}
              disabled={submitting}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bento-cta text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>Submit Jawaban</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRestartModal(true)}
              disabled={submitting || restarting}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 hover:bg-[#FAFAF9] dark:hover:bg-white/10 text-[#64748B] dark:text-zinc-300 hover:text-[#1E2238] dark:hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Ulangi dari Awal</span>
            </button>
          </div>
        </aside>
      </main>

      {/* Sticky Bottom Control Bar */}
      <footer className="sticky bottom-0 z-30 bento-sticky-bar pb-safe">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="min-h-[44px] px-3 sm:px-4 py-2 rounded-xl border border-[#E5E5E2] dark:border-white/12 bg-white dark:bg-[#1A1F2E] hover:bg-[#FAFAF9] dark:hover:bg-white/10 disabled:opacity-40 text-[#1E2238] dark:text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          <button
            type="button"
            onClick={toggleFlag}
            aria-pressed={isFlagged}
            className={`min-h-[44px] px-3 sm:px-4 py-2 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors ${
              isFlagged
                ? 'bg-[#FEF3C7] dark:bg-amber-500/20 border-[#F59E0B] text-[#B45309] dark:text-amber-200'
                : 'bg-[#FAFAF9] dark:bg-[#1A1F2E] border-[#E5E5E2] dark:border-white/12 hover:bg-[#F5F5F4] dark:hover:bg-white/10 text-[#64748B] dark:text-zinc-300'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isFlagged ? 'fill-[#F59E0B] text-[#F59E0B]' : ''}`} />
            <span>{isFlagged ? 'Ditandai' : 'Tandai Soal'}</span>
          </button>

          {currentIndex < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
              className="min-h-[44px] px-4 sm:px-5 py-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1 shadow-xs transition-colors"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowConfirmModal(true)}
              disabled={submitting}
              className="min-h-[44px] px-4 sm:px-5 py-2 rounded-xl bento-cta text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>Kumpulkan</span>
            </button>
          )}
        </div>
      </footer>

      {/* Mobile Question Navigator Bottom Sheet */}
      {showMobileNav && (
        <div className="fixed inset-0 z-50 bg-[#1E2238]/55 backdrop-blur-xs flex items-end lg:hidden">
          <div className="w-full rounded-t-[24px] bg-white dark:bg-[#131722] border-t border-[#E5E5E2] dark:border-white/12 p-5 pb-safe max-h-[80dvh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white">Pilih Nomor Soal</h3>
                <p className="text-xs text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                  Terjawab {answeredCount}/{questions.length} · Ditandai {flagged.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileNav(false)}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[#FAFAF9] dark:bg-white/10 border border-[#E5E5E2] dark:border-white/12 text-[#1E2238] dark:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = typeof answers[q.id] === 'number';
                const isQFlagged = flagged.includes(q.id);
                let cls = 'bg-[#FAFAF9] dark:bg-[#1A1F2E] border-[#E5E5E2] dark:border-white/12 text-[#64748B] dark:text-zinc-300';
                if (isQFlagged) cls = 'bg-[#FEF3C7] dark:bg-amber-500/20 border-[#F59E0B] text-[#B45309] dark:text-amber-200';
                else if (isAnswered) cls = 'bg-[#ECFDF5] dark:bg-emerald-500/20 border-[#10B981]/60 text-[#059669] dark:text-emerald-200';
                if (isCurrent) cls += ' ring-2 ring-[#6366F1] border-[#6366F1]';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setShowMobileNav(false);
                    }}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold font-mono-tabular ${cls}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#E5E5E2] dark:border-white/10 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowMobileNav(false);
                  handleSaveAndExit();
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Simpan & Keluar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileNav(false);
                  setShowRestartModal(true);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFBEB] dark:bg-amber-500/15 border border-[#FCD34D] dark:border-amber-400/35 text-xs font-bold text-[#B45309] dark:text-amber-300 flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Ulangi dari Awal</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* High-Resolution Image Lightbox */}
      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 p-4 flex items-center justify-center"
        >
          <button
            type="button"
            onClick={() => setZoomImageUrl(null)}
            aria-label="Tutup perbesaran foto"
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-white/15 text-white flex items-center justify-center"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={zoomImageUrl}
            alt="Foto soal resolusi penuh"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[90dvh] object-contain rounded-lg"
          />
        </div>
      )}

      {/* Submit Confirmation Dialog */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs p-4 flex items-center justify-center">
          <div className="w-full max-w-md bento-card p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-[#F59E0B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-lg font-extrabold text-[#1E2238] dark:text-white">Kumpulkan Simulasi Sekarang?</h3>
                <p className="text-sm text-[#64748B] dark:text-zinc-300 leading-relaxed">
                  Anda telah menjawab <strong className="text-[#1E2238] dark:text-white">{answeredCount}</strong> dari{' '}
                  <strong className="text-[#1E2238] dark:text-white">{questions.length}</strong> soal.
                  {flagged.length > 0 && ` Masih ada ${flagged.length} soal ditandai ragu-ragu.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 text-sm font-semibold text-[#1E2238] dark:text-zinc-200 hover:bg-[#FAFAF9] dark:hover:bg-white/10"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => performSubmit(false)}
                className="min-h-[44px] px-5 py-2 rounded-xl bento-cta text-sm font-bold"
              >
                {submitting ? 'Memproses...' : 'Ya, Kumpulkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restart From Question 1 Confirmation Dialog */}
      {showRestartModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs p-4 flex items-center justify-center">
          <div className="w-full max-w-md bento-card p-6 space-y-4">
            <div className="flex items-start gap-3">
              <RotateCcw className="w-6 h-6 text-[#F59E0B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                  Ulangi Step {examSession.step.stepNumber} dari Awal?
                </h3>
                <p className="text-sm text-[#64748B] dark:text-zinc-300 leading-relaxed">
                  Jawaban pada percobaan yang sedang berjalan akan direset ke Soal #1 dengan waktu penuh
                  60 menit. Riwayat hasil ujian sebelumnya tetap tersimpan aman.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowRestartModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 text-sm font-semibold text-[#1E2238] dark:text-zinc-200 hover:bg-[#FAFAF9] dark:hover:bg-white/10"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={restarting}
                onClick={handleConfirmRestart}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-white text-sm font-bold"
              >
                {restarting ? 'Memulai Ulang...' : 'Ya, Ulangi dari Awal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
