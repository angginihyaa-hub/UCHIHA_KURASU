import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid,
  RotateCcw,
  Send,
  X,
  ZoomIn,
} from 'lucide-react';
import { api, ApiError, type ExamStartResponse } from '../lib/api';
import { SECTION_LABELS, type ExamAttempt } from '../types/jft';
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
      <div className="min-h-dvh bg-[#141519] text-white flex flex-col items-center justify-center p-6">
        <p className="text-sm text-zinc-300 mb-4">Soal tidak tersedia.</p>
        <button
          type="button"
          onClick={onExitToDashboard}
          className="px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-sm font-semibold"
        >
          Kembali ke Dashboard
        </button>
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
    <div className="dojo-shell dojo-grid-bg text-[#F3F4F6] flex flex-col">
      {/* Compact Sticky Top CBT Bar + Live Progress Line */}
      <header className="sticky top-0 z-30 dojo-header">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={handleSaveAndExit}
              disabled={savingExit || submitting}
              title="Simpan progres dan kembali ke Dashboard"
              className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{savingExit ? 'Menyimpan...' : 'Simpan & Keluar'}</span>
              <span className="sm:hidden">{savingExit ? '...' : 'Simpan'}</span>
            </button>
            <span className="hidden md:inline-flex items-center gap-2 text-xs text-zinc-300 truncate">
              <span className="px-2 py-0.5 rounded-md bg-red-500/15 border border-red-400/25 text-red-300 font-bold font-mono-tabular">
                STEP {examSession.step.stepNumber}
              </span>
              <span className="truncate">{studentName}</span>
            </span>
          </div>

          {/* Prominent Countdown Timer */}
          <div
            className={`px-3 sm:px-4 py-1.5 rounded-xl border flex items-center gap-1.5 sm:gap-2 font-mono-tabular text-sm sm:text-base font-extrabold shrink-0 transition-colors ${
              isLowTime
                ? 'bg-red-950/90 border-red-500 text-red-200 animate-pulse shadow-[0_0_20px_-4px_rgba(239,68,68,0.65)]'
                : 'bg-[#0B0D13]/90 border-white/15 text-white'
            }`}
          >
            <Clock className="w-4 h-4 text-red-400" />
            <span>{formatCountdown(remainingSeconds)}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowMobileNav(true)}
              className="lg:hidden min-h-[40px] px-2.5 rounded-xl bg-white/[0.05] border border-white/15 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
            >
              <Grid className="w-4 h-4" />
              <span className="font-mono-tabular">
                {currentIndex + 1}/{questions.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowConfirmModal(true)}
              disabled={submitting}
              className="min-h-[40px] px-3 sm:px-4 rounded-xl dojo-btn-primary text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Selesai</span>
            </button>
          </div>
        </div>
        {/* Thin Live Completion Progress Bar */}
        <div className="w-full h-0.5 bg-white/[0.06]">
          <div
            className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400 transition-all duration-300"
            style={{ width: `${answeredPct}%` }}
          />
        </div>
      </header>

      {syncError && (
        <div className="bg-amber-950/70 border-b border-amber-500/40 px-4 py-2 text-xs text-amber-200 text-center">
          {syncError}
        </div>
      )}

      {/* Main CBT Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center Bright High-Contrast Question Card */}
        <section className="lg:col-span-8 xl:col-span-9 space-y-4">
          <div className="rounded-2xl bg-white text-zinc-900 border border-zinc-200 shadow-lg overflow-hidden">
            {/* Question Header Strip */}
            <div className="px-5 sm:px-7 py-4 bg-[#FAF9F7] border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-zinc-700">
                <span className="font-bold text-[#991B1B] font-mono-tabular">
                  Soal {currentIndex + 1} / {questions.length}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold font-jp text-zinc-900">{sectionMeta.jp}</span>
              </div>

              <button
                type="button"
                onClick={toggleFlag}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  isFlagged
                    ? 'bg-amber-100 border-amber-400 text-amber-900'
                    : 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{isFlagged ? 'Ditandai Ragu' : 'Tandai Ragu-ragu'}</span>
              </button>
            </div>

            {/* Question Body */}
            <div className="p-5 sm:p-7 space-y-6">
              {/* Audio Player for Chokai */}
              {currentQuestion.audioUrl && (
                <AudioPlayer
                  audioUrl={currentQuestion.audioUrl}
                  audioScriptJp={currentQuestion.audioScriptJp}
                  playCount={audioPlayCounts[currentQuestion.id] || 0}
                  maxPlays={currentQuestion.maxAudioPlays}
                  onPlayIncrement={incrementAudioPlay}
                />
              )}

              {/* High-Sharpness Original Photo / Image */}
              {currentQuestion.imageUrl && (
                <div className="space-y-2">
                  <div className="relative rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
                    <img
                      src={currentQuestion.imageUrl}
                      alt={`Gambar soal nomor ${currentIndex + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[440px] object-contain mx-auto bg-zinc-50"
                    />
                    <button
                      type="button"
                      onClick={() => setZoomImageUrl(currentQuestion.imageUrl || null)}
                      className="absolute bottom-3 right-3 min-h-[40px] px-3 py-1.5 rounded-lg bg-black/75 hover:bg-black text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-sm"
                    >
                      <ZoomIn className="w-4 h-4" />
                      <span>Perbesar Foto</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Prompt Text (Bahasa Jepang + Penanda Merah Target Kanji/Kotoba) */}
              <div className="space-y-2.5">
                <p className="font-jp text-lg sm:text-xl font-medium text-zinc-900 whitespace-pre-line leading-[1.8]">
                  <HighlightedJapaneseText
                    text={currentQuestion.promptJp}
                    highlightTargets={currentQuestion.highlightTargets}
                  />
                </p>
              </div>

              {/* Answer Options (supports 2-4 options & image-based choices) */}
              {currentQuestion.optionImages?.some(Boolean) ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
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
                        className={`relative rounded-xl border p-3 flex flex-col gap-2.5 cursor-pointer transition-all active:scale-[0.995] ${
                          isSelected
                            ? 'bg-red-50 border-[#B91C1C] ring-2 ring-[#B91C1C]/20 text-zinc-950'
                            : 'bg-white border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50 text-zinc-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#B91C1C] text-white'
                                : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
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
                              className="min-h-[32px] min-w-[32px] px-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {optImg ? (
                          <>
                            <div className="w-full h-36 rounded-lg overflow-hidden border border-zinc-200 bg-white flex items-center justify-center p-1">
                              <img
                                src={optImg}
                                alt={opt || `Pilihan ${letter}`}
                                referrerPolicy="no-referrer"
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                            {opt && (
                              <span className="font-jp text-sm leading-snug font-medium text-center">
                                {opt}
                              </span>
                            )}
                          </>
                        ) : (
                          opt && (
                            <div className="w-full min-h-[144px] flex-1 rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-3 py-4 flex items-center justify-center">
                              <span className="font-jp text-base leading-relaxed font-medium text-center">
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
                        className={`w-full min-h-[54px] px-4 py-3.5 rounded-xl border text-left flex items-start gap-3.5 transition-all active:scale-[0.995] ${
                          isSelected
                            ? 'bg-red-50 border-[#B91C1C] ring-2 ring-[#B91C1C]/20 text-zinc-950'
                            : 'bg-white border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50 text-zinc-800'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-[#B91C1C] text-white'
                              : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="font-jp text-base sm:text-[17px] leading-relaxed font-medium">
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom Prev / Next Bar inside card */}
            <div className="px-5 sm:px-7 py-4 bg-[#FAF9F7] border-t border-zinc-200 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-100 disabled:opacity-40 text-zinc-800 text-sm font-semibold flex items-center gap-1.5"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Send className="w-4 h-4" />
                  <span>Kumpulkan Ujian</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Desktop Sidebar Question Navigator */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 rounded-3xl dojo-card p-5 space-y-5 sticky top-20">
          <div className="space-y-1">
            <h2 className="text-sm font-extrabold text-white">Navigasi Nomor Soal</h2>
            <p className="text-xs text-zinc-400 font-mono-tabular">
              Terjawab {answeredCount} dari {questions.length} soal ({answeredPct}%)
            </p>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = typeof answers[q.id] === 'number';
              const isQFlagged = flagged.includes(q.id);

              let cls = 'bg-[#141519] border-white/15 text-zinc-300 hover:border-white/40';
              if (isQFlagged) {
                cls = 'bg-amber-500/20 border-amber-400 text-amber-200';
              } else if (isAnswered) {
                cls = 'bg-emerald-600/25 border-emerald-500/60 text-emerald-200';
              }
              if (isCurrent) {
                cls += ' ring-2 ring-[#DC2626]';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`min-h-[42px] rounded-lg border text-xs font-bold font-mono-tabular transition-all ${cls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-zinc-400">
            <div className="flex items-center justify-between">
              <span>Sudah dijawab</span>
              <span className="font-mono-tabular text-emerald-400 font-semibold">{answeredCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Ragu-ragu</span>
              <span className="font-mono-tabular text-amber-400 font-semibold">{flagged.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Belum dijawab</span>
              <span className="font-mono-tabular text-zinc-300 font-semibold">
                {questions.length - answeredCount}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowConfirmModal(true)}
              disabled={submitting}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl dojo-btn-primary text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Submit Jawaban</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRestartModal(true)}
              disabled={submitting || restarting}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-white/15 hover:bg-white/5 text-zinc-300 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Ulangi dari Awal</span>
            </button>
          </div>
        </aside>
      </main>

      {/* Mobile Question Navigator Bottom Sheet */}
      {showMobileNav && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end lg:hidden">
          <div className="w-full rounded-t-3xl dojo-card border-t border-white/15 p-5 pb-safe max-h-[80dvh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Pilih Nomor Soal</h3>
                <p className="text-xs text-zinc-400 font-mono-tabular">
                  Terjawab {answeredCount}/{questions.length} · Ragu {flagged.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileNav(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = typeof answers[q.id] === 'number';
                const isQFlagged = flagged.includes(q.id);
                let cls = 'bg-[#141519] border-white/15 text-zinc-300';
                if (isQFlagged) cls = 'bg-amber-500/20 border-amber-400 text-amber-200';
                else if (isAnswered) cls = 'bg-emerald-600/25 border-emerald-500/60 text-emerald-200';
                if (isCurrent) cls += ' ring-2 ring-[#DC2626]';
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

            <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowMobileNav(false);
                  handleSaveAndExit();
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-white/15 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5"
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
                className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-500/40 text-xs font-semibold text-amber-300 flex items-center justify-center gap-1.5"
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
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md rounded-3xl dojo-card p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">Kumpulkan Simulasi Sekarang?</h3>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  Anda telah menjawab <strong className="text-white">{answeredCount}</strong> dari{' '}
                  <strong className="text-white">{questions.length}</strong> soal.
                  {flagged.length > 0 && ` Masih ada ${flagged.length} soal ditandai ragu-ragu.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-white/15 text-sm font-semibold text-zinc-200 hover:bg-white/5"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => performSubmit(false)}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold"
              >
                {submitting ? 'Memproses...' : 'Ya, Kumpulkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restart From Question 1 Confirmation Dialog */}
      {showRestartModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md rounded-3xl dojo-card p-6 space-y-4">
            <div className="flex items-start gap-3">
              <RotateCcw className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">
                  Ulangi Step {examSession.step.stepNumber} dari Awal?
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  Jawaban pada percobaan yang sedang berjalan akan direset ke Soal #1 dengan waktu penuh
                  60 menit. Riwayat hasil ujian sebelumnya tetap tersimpan aman.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowRestartModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-white/15 text-sm font-semibold text-zinc-200 hover:bg-white/5"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={restarting}
                onClick={handleConfirmRestart}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold"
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
