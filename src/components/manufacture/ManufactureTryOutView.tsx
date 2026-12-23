import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  Flag,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  MessageCircle,
  RotateCcw,
  Wrench,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import {
  TRYOUT_SETS,
  applyTryOutRandomOrder,
  clearTryOutDraft,
  createRandomTryOutOrder,
  evaluateTryOutSet,
  getTryOutSet,
  loadAllTryOutDrafts,
  loadTryOutDraft,
  loadTryOutResults,
  saveTryOutDraft,
  saveTryOutResult,
} from '../../data/manufacture/tryoutSets';
import { api } from '../../lib/api';
import {
  buildManufactureWhatsappUrl,
  formatPercentDetail,
  nextManufactureWhatsappNo,
  triggerManufactureWhatsappAutoSend,
  type ManufactureWhatsappPayload,
} from '../../lib/whatsapp';
import { MenuLockButton } from '../MenuLockButton';
import type {
  TryOutAttemptResult,
  TryOutDraftState,
  TryOutQuestion,
  TryOutSet,
} from '../../types/tryout';

export interface ManufactureTryOutViewProps {
  onBack: () => void;
  studentName?: string;
  studentUsername?: string;
  isHost?: boolean;
  menuLocks?: Record<string, boolean>;
  lockBusyKey?: string | null;
  onToggleMenuLock?: (key: string) => void;
}

type StatusFilter = 'all' | 'unattempted' | 'completed';
type SectionFocus = 'all' | 'teori' | 'praktik';

export const ManufactureTryOutView: React.FC<ManufactureTryOutViewProps> = ({
  onBack,
  studentName,
  studentUsername,
  isHost,
  menuLocks = {},
  lockBusyKey,
  onToggleMenuLock,
}) => {
  const [resultsMap, setResultsMap] = useState<Record<number, TryOutAttemptResult>>(() =>
    loadTryOutResults(),
  );
  const [draftsMap, setDraftsMap] = useState<Record<number, TryOutDraftState>>(() =>
    loadAllTryOutDrafts(),
  );

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sectionFocus, setSectionFocus] = useState<SectionFocus>('all');
  const [emptySlotNotice, setEmptySlotNotice] = useState<TryOutSet | null>(null);
  const [lockedSetNotice, setLockedSetNotice] = useState<string | null>(null);

  const [activeSetNumber, setActiveSetNumber] = useState<number | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [showFurigana, setShowFurigana] = useState(true);
  const [showNavGrid, setShowNavGrid] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<{ src: string; caption?: string } | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [evaluationResult, setEvaluationResult] = useState<TryOutAttemptResult | null>(null);
  const [wrongOnlyFilter, setWrongOnlyFilter] = useState(false);
  const [sessionStartedAt, setSessionStartedAt] = useState<number>(() => Date.now());
  const [whatsappPayload, setWhatsappPayload] = useState<ManufactureWhatsappPayload | null>(null);
  const [sessionOrder, setSessionOrder] = useState<{
    questionOrder: string[];
    optionOrderById: Record<string, string[]>;
  } | null>(null);

  const activeSet: TryOutSet | null = useMemo(
    () => (activeSetNumber !== null ? getTryOutSet(activeSetNumber) : null),
    [activeSetNumber],
  );

  const randomizedSetQuestions: TryOutQuestion[] = useMemo(() => {
    if (!activeSet) return [];
    if (!sessionOrder) return activeSet.questions;
    return applyTryOutRandomOrder(
      activeSet.questions,
      sessionOrder.questionOrder,
      sessionOrder.optionOrderById,
    );
  }, [activeSet, sessionOrder]);

  const activeQuestions: TryOutQuestion[] = useMemo(() => {
    if (sectionFocus === 'teori') {
      return randomizedSetQuestions.filter((q) => q.section === 'teori');
    }
    if (sectionFocus === 'praktik') {
      return randomizedSetQuestions.filter((q) => q.section === 'praktik');
    }
    return randomizedSetQuestions;
  }, [randomizedSetQuestions, sectionFocus]);

  const currentQuestion: TryOutQuestion | null = activeQuestions[currentIndex] || null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSetNumber, evaluationResult]);

  // Persist draft automatically while in an active session
  useEffect(() => {
    if (activeSetNumber === null || evaluationResult !== null || !activeSet) return;
    if (activeQuestions.length === 0) return;

    saveTryOutDraft({
      setNumber: activeSetNumber,
      currentIndex,
      answers,
      flaggedIds,
      questionOrder: sessionOrder?.questionOrder,
      optionOrderById: sessionOrder?.optionOrderById,
      updatedAt: new Date().toISOString(),
    });
    setDraftsMap(loadAllTryOutDrafts());
  }, [activeSetNumber, activeSet, activeQuestions.length, currentIndex, answers, flaggedIds, sessionOrder, evaluationResult]);

  const startSet = (setItem: TryOutSet) => {
    if (setItem.questions.length === 0) {
      setEmptySlotNotice(setItem);
      return;
    }

    const existingDraft = loadTryOutDraft(setItem.setNumber);
    const nextOrder =
      existingDraft?.questionOrder && existingDraft.questionOrder.length > 0
        ? {
            questionOrder: existingDraft.questionOrder,
            optionOrderById: existingDraft.optionOrderById || {},
          }
        : createRandomTryOutOrder(setItem.questions);
    setSessionOrder(nextOrder);

    const filteredQuestions =
      sectionFocus === 'teori'
        ? setItem.questions.filter((q) => q.section === 'teori')
        : sectionFocus === 'praktik'
        ? setItem.questions.filter((q) => q.section === 'praktik')
        : setItem.questions;

    const maxIdx = Math.max(0, filteredQuestions.length - 1);
    setActiveSetNumber(setItem.setNumber);
    setCurrentIndex(
      existingDraft ? Math.min(Math.max(0, existingDraft.currentIndex), maxIdx) : 0,
    );
    setAnswers(existingDraft?.answers || {});
    setFlaggedIds(existingDraft?.flaggedIds || []);
    setEvaluationResult(null);
    setWrongOnlyFilter(false);
    setShowNavGrid(false);
    setLightboxSrc(null);
    setSessionStartedAt(Date.now());
    setWhatsappPayload(null);
  };

  const restartSet = (setItem: TryOutSet) => {
    clearTryOutDraft(setItem.setNumber);
    setDraftsMap(loadAllTryOutDrafts());
    setSessionOrder(createRandomTryOutOrder(setItem.questions));
    setAnswers({});
    setFlaggedIds([]);
    setCurrentIndex(0);
    setEvaluationResult(null);
    setWrongOnlyFilter(false);
    setShowNavGrid(false);
    setSessionStartedAt(Date.now());
    setWhatsappPayload(null);
  };

  const handleSelectOption = (questionId: string, optionKey: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionKey }));
  };

  const handleToggleFlag = (questionId: string) => {
    setFlaggedIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId],
    );
  };

  const handleSubmitTryOut = () => {
    if (!activeSet) return;
    const result = evaluateTryOutSet(activeSet, answers, randomizedSetQuestions);
    const nextResults = saveTryOutResult(result);
    setResultsMap(nextResults);
    clearTryOutDraft(activeSet.setNumber);
    setDraftsMap(loadAllTryOutDrafts());
    setEvaluationResult(result);
    setWrongOnlyFilter(false);
    const durationSeconds = Math.max(1, Math.round((Date.now() - sessionStartedAt) / 1000));
    const exactPct =
      result.totalQuestions > 0
        ? (result.totalScore / result.totalQuestions) * 100
        : 0;
    const isPassed = result.totalQuestions > 0 && exactPct >= 80;
    const submittedAtIso = new Date().toISOString();
    const waPayload: ManufactureWhatsappPayload = {
      no: nextManufactureWhatsappNo(),
      durationSeconds,
      studentName: studentName || studentUsername || 'Peserta',
      studentUsername,
      kategoriShiken: `Manufacture · ${activeSet.title}`,
      passed: isPassed,
      score: result.totalScore,
      maxScore: result.totalQuestions,
      submittedAt: submittedAtIso,
    };
    setWhatsappPayload(waPayload);
    triggerManufactureWhatsappAutoSend(waPayload);
    void api
      .submitManufactureScore({
        category: 'tryout',
        bab: activeSet.id,
        title: activeSet.title,
        score: result.totalScore,
        maxScore: result.totalQuestions,
        kkm: 80,
        wrongCount: Math.max(0, result.totalQuestions - result.totalScore),
        durationSeconds,
        submittedAt: submittedAtIso,
      })
      .catch(() => {
        // ignore transient network error
      });
  };

  const completedCount = Object.keys(resultsMap).length;
  const readySetsCount = TRYOUT_SETS.filter((s) => s.questions.length > 0).length;

  const filteredSets = useMemo(() => {
    return TRYOUT_SETS.filter((s) => {
      const done = Boolean(resultsMap[s.setNumber]);
      if (statusFilter === 'completed' && !done) return false;
      if (statusFilter === 'unattempted' && done) return false;
      return true;
    });
  }, [statusFilter, resultsMap]);

  // ==================== 1. LOBBY TRYOUT (SET 1 - SET 20) ====================
  if (activeSetNumber === null || !activeSet) {
    return (
      <section aria-label="Try Out SSW Manufaktur" className="space-y-5 animate-fade-up pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Menu Manufacture</span>
          </button>

          <div className="flex items-center gap-2">
            {onToggleMenuLock && (
              <MenuLockButton
                isHost={isHost}
                locked={menuLocks['manufacture:tryout'] ?? true}
                busy={lockBusyKey === 'manufacture:tryout'}
                onToggle={() => onToggleMenuLock('manufacture:tryout')}
                lockedLabel="Menu TryOut Terkunci"
                unlockedLabel="Menu TryOut Terbuka"
              />
            )}
            <span className="px-3 py-1.5 rounded-full bg-violet-50 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-400/30 text-violet-700 dark:text-violet-300 text-xs font-extrabold font-mono-tabular">
              Selesai: {completedCount} / 20 Set · KKM 80%
            </span>
          </div>
        </div>

        {/* Hero Header */}
        <div className="bento-card rounded-3xl p-5 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-400/30 text-violet-700 dark:text-violet-300 text-xs font-extrabold">
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>TRYOUT</span>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 text-xs font-bold font-mono-tabular">
              20 Set · 50 Soal / Set
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold font-mono-tabular">
              {readySetsCount} / 20 Set Terisi
            </span>
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
              Try Out Resmi SSW Manufaktur (Set 1 – Set 20)
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400 mt-1">
              Struktur ujian resmi: <span className="font-bold text-[#1E2238] dark:text-zinc-200">40 Soal Teori (学科 · Benar/Salah)</span> +{' '}
              <span className="font-bold text-[#1E2238] dark:text-zinc-200">10 Soal Praktik (実技 · Pilihan Ganda A–D)</span>. Total skor 50 poin (bilangan bulat).
            </p>
          </div>

          {/* Filter Cepat */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E5E7EB]/80 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Semua Set (20)' },
                  { id: 'unattempted', label: 'Belum Dikerjakan' },
                  { id: 'completed', label: 'Selesai' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    statusFilter === item.id
                      ? 'bg-[#1E2238] dark:bg-white text-white dark:text-[#1E2238]'
                      : 'bg-[#F6F7F9] dark:bg-white/5 text-[#64748B] dark:text-zinc-300 hover:bg-[#EEF0F4] dark:hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#64748B] dark:text-zinc-400 mr-1">
                Fokus Bagian:
              </span>
              {(
                [
                  { id: 'all', label: 'Semua (50)' },
                  { id: 'teori', label: 'Teori (40)' },
                  { id: 'praktik', label: 'Praktik (10)' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSectionFocus(item.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    sectionFocus === item.id
                      ? 'bg-violet-600 text-white'
                      : 'bg-[#F6F7F9] dark:bg-white/5 text-[#64748B] dark:text-zinc-300 hover:bg-[#EEF0F4] dark:hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Empty Slot Notice */}
        {emptySlotNotice && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/30 p-4 flex items-start justify-between gap-3">
            <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-extrabold">
                Slot {emptySlotNotice.title} siap diisi soal ({emptySlotNotice.sourceLabel})
              </p>
              <p className="text-xs opacity-90">
                Data soal Set {emptySlotNotice.setNumber} belum dimasukkan. Tempelkan array JSON ke{' '}
                <code className="font-mono-tabular font-bold">TRYOUT_QUESTION_OVERRIDES[{emptySlotNotice.setNumber}]</code> di{' '}
                <code className="font-mono-tabular font-bold">src/data/manufacture/tryoutSets.ts</code> untuk mengaktifkan set ini.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEmptySlotNotice(null)}
              className="p-1.5 rounded-xl hover:bg-amber-100 dark:hover:bg-white/10 text-amber-800 dark:text-amber-200"
              aria-label="Tutup pemberitahuan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Grid 20 Set Try Out */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredSets.map((setItem) => {
            const result = resultsMap[setItem.setNumber];
            const draft = draftsMap[setItem.setNumber];
            const isReady = setItem.questions.length > 0;
            const draftAnsweredCount = draft ? Object.keys(draft.answers).length : 0;
            const setLockKey = `manufacture:tryout-set:${setItem.setNumber}`;
            const isSetLocked = Boolean(menuLocks[setLockKey]);
            const resultPassed =
              result && result.totalQuestions > 0
                ? (result.totalScore / result.totalQuestions) * 100 >= 80
                : false;

            const handleOpenSet = () => {
              if (!isHost && isSetLocked) {
                setLockedSetNotice(`${setItem.title} sedang dikunci oleh Admin.`);
                return;
              }
              startSet(setItem);
            };

            return (
              <div
                key={setItem.id}
                role="button"
                tabIndex={0}
                onClick={handleOpenSet}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenSet();
                  }
                }}
                className={`group cursor-pointer bento-card-interactive rounded-3xl p-5 text-left flex flex-col justify-between gap-4 ${
                  !isHost && isSetLocked ? 'opacity-75' : ''
                }`}
              >
                <div className="space-y-3 w-full">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-400/30 text-violet-700 dark:text-violet-300 text-xs font-extrabold font-mono-tabular">
                      SET {String(setItem.setNumber).padStart(2, '0')}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {onToggleMenuLock && (
                        <MenuLockButton
                          isHost={isHost}
                          locked={isSetLocked}
                          busy={lockBusyKey === setLockKey}
                          onToggle={() => onToggleMenuLock(setLockKey)}
                        />
                      )}
                      {!isHost && isSetLocked ? (
                        <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-amber-700 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>Terkunci</span>
                        </span>
                      ) : result ? (
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-extrabold font-mono-tabular ${
                            resultPassed
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {resultPassed ? 'Lulus' : 'Tidak Lulus'} · {result.totalScore}/{result.totalQuestions}
                        </span>
                      ) : draftAnsweredCount > 0 ? (
                        <span className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 text-sky-700 dark:text-sky-300 text-[11px] font-bold font-mono-tabular">
                          Progres {draftAnsweredCount}/{setItem.totalQuestions}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#64748B] dark:text-zinc-300 text-[11px] font-bold">
                          Belum dikerjakan
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-extrabold text-[#1E2238] dark:text-white">
                      {setItem.title}
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-1">
                      40 Teori (学科) · 10 Praktik (実技)
                    </p>
                  </div>
                </div>

                <div className="w-full pt-3 border-t border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between gap-2 text-xs font-bold">
                  {result ? (
                    <span className="text-[11px] text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                      Teori {result.teoriScore}/{result.teoriTotal} · Praktik {result.praktikScore}/{result.praktikTotal}
                    </span>
                  ) : (
                    <span
                      className={`text-[11px] font-bold ${
                        isReady
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[#64748B] dark:text-zinc-400'
                      }`}
                    >
                      {isReady ? 'Siap Dikerjakan' : 'Slot Menunggu Soal'}
                    </span>
                  )}

                  <span className="inline-flex items-center gap-1 text-[#FF4F38] group-hover:translate-x-0.5 transition-transform">
                    <span>{draftAnsweredCount > 0 && !result ? 'Lanjut' : 'Buka'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {lockedSetNotice && (
          <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
            <div className="w-full max-w-sm bento-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-[#1E2238] dark:text-white">
                  {lockedSetNotice}
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setLockedSetNotice(null)}
                  className="px-4 py-2 rounded-xl bg-[#1E2238] dark:bg-white text-white dark:text-[#1E2238] text-xs font-extrabold"
                >
                  Mengerti
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  // ==================== 2. EVALUASI AKHIR TRYOUT ====================
  if (evaluationResult) {
    const reviewItems = randomizedSetQuestions.filter((q) => {
      if (sectionFocus !== 'all' && q.section !== sectionFocus) return false;
      if (!wrongOnlyFilter) return true;
      return evaluationResult.answers[q.id] !== q.answer;
    });
    const wrongTotal = randomizedSetQuestions.filter(
      (q) => evaluationResult.answers[q.id] !== q.answer,
    ).length;

    return (
      <section aria-label="Evaluasi Try Out" className="space-y-5 animate-fade-up pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveSetNumber(null);
              setEvaluationResult(null);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar 20 Set</span>
          </button>

          <button
            type="button"
            onClick={() => restartSet(activeSet)}
            className="min-h-[40px] px-4 py-2 rounded-2xl bg-[#FF4F38] hover:bg-[#E03D27] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Ulangi Set</span>
          </button>
        </div>

        {/* Ringkasan Skor Integer */}
        <div className="bento-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-400/30 text-violet-700 dark:text-violet-300 text-xs font-extrabold">
                  <Award className="w-3.5 h-3.5" />
                  <span>HASIL EVALUASI · {activeSet.title.toUpperCase()}</span>
                </span>
                {(() => {
                  const exactPct =
                    evaluationResult.totalQuestions > 0
                      ? (evaluationResult.totalScore / evaluationResult.totalQuestions) * 100
                      : 0;
                  const passedKkm = evaluationResult.totalQuestions > 0 && exactPct >= 80;
                  return (
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-extrabold font-mono-tabular ${
                        passedKkm
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {passedKkm ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {passedKkm ? 'LULUS' : 'TIDAK LULUS'} ({formatPercentDetail(evaluationResult.totalScore, evaluationResult.totalQuestions)}% · KKM 80%)
                      </span>
                    </span>
                  );
                })()}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E2238] dark:text-white">
                Skor Total: <span className="font-mono-tabular text-[#FF4F38]">{evaluationResult.totalScore} / {evaluationResult.totalQuestions}</span>
              </h1>
            </div>

            <div className="grid grid-cols-2 gap-3 w-full sm:w-auto">
              <div className="rounded-2xl bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-400/30 px-4 py-3">
                <div className="text-[11px] font-bold text-orange-700 dark:text-orange-300">
                  Teori (学科)
                </div>
                <div className="text-xl font-extrabold text-orange-900 dark:text-white font-mono-tabular">
                  {evaluationResult.teoriScore} / {evaluationResult.teoriTotal}
                </div>
              </div>
              <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-400/30 px-4 py-3">
                <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                  Praktik (実技)
                </div>
                <div className="text-xl font-extrabold text-indigo-900 dark:text-white font-mono-tabular">
                  {evaluationResult.praktikScore} / {evaluationResult.praktikTotal}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E7EB]/80 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setWrongOnlyFilter((v) => !v)}
                className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold border transition-colors ${
                  wrongOnlyFilter
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-white dark:bg-[#131722] border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-white hover:bg-[#F6F7F9] dark:hover:bg-white/10'
                }`}
              >
                {wrongOnlyFilter
                  ? `Menampilkan Soal Salah (${wrongTotal})`
                  : `Review Soal Salah Saja (${wrongTotal})`}
              </button>

              <button
                type="button"
                onClick={() => setShowFurigana((v) => !v)}
                className="px-3.5 py-2 rounded-2xl text-xs font-bold bg-[#F6F7F9] dark:bg-white/5 border border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 inline-flex items-center gap-1.5"
              >
                {showFurigana ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>Furigana {showFurigana ? 'ON' : 'OFF'}</span>
              </button>

              {whatsappPayload && (
                <a
                  href={buildManufactureWhatsappUrl(whatsappPayload)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Kirim Hasil ke WhatsApp (+6281287386016)</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Daftar Pembahasan Per Soal */}
        <div className="space-y-3">
          {reviewItems.length === 0 ? (
            <div className="bento-card rounded-3xl p-8 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="text-base font-extrabold text-[#1E2238] dark:text-white">
                Semua soal pada filter ini terjawab benar!
              </p>
            </div>
          ) : (
            reviewItems.map((q) => {
              const userAns = evaluationResult.answers[q.id];
              const isCorrect = userAns === q.answer;
              const userOpt = q.options.find((o) => o.key === userAns);
              const correctOpt = q.options.find((o) => o.key === q.answer);

              return (
                <div
                  key={q.id}
                  className={`bento-card rounded-3xl p-5 space-y-3 border-l-4 ${
                    isCorrect
                      ? 'border-l-emerald-500'
                      : 'border-l-rose-500'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 text-xs font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
                        No. {q.number}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          q.section === 'teori'
                            ? 'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300'
                            : 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                        }`}
                      >
                        {q.section === 'teori' ? 'Teori (学科)' : 'Praktik (実技)'}
                      </span>
                    </div>

                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Benar</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-extrabold">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Salah</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <p className="font-jp text-base font-bold text-[#1E2238] dark:text-white leading-relaxed">
                      {q.question_jp}
                    </p>
                    {showFurigana && q.furigana && (
                      <p className="font-jp text-xs text-[#64748B] dark:text-zinc-400">
                        {q.furigana}
                      </p>
                    )}
                    <p className="text-xs sm:text-sm text-[#475569] dark:text-zinc-300">
                      {q.translation_id}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="rounded-2xl bg-[#F6F7F9] dark:bg-white/5 px-3 py-2">
                      <span className="font-bold text-[#64748B] dark:text-zinc-400">
                        Jawaban Kamu:{' '}
                      </span>
                      <span
                        className={`font-extrabold ${
                          isCorrect
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {userAns
                          ? `${userAns}. ${userOpt?.label || ''}`
                          : 'Tidak dijawab'}
                      </span>
                    </div>
                    <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 px-3 py-2">
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        Kunci Jawaban:{' '}
                      </span>
                      <span className="font-extrabold text-emerald-800 dark:text-emerald-200">
                        {q.answer}. {correctOpt?.label || ''}
                      </span>
                    </div>
                  </div>

                  {q.explanation_id && (
                    <div className="rounded-2xl bg-[#F8FAFC] dark:bg-white/5 border border-[#E5E7EB] dark:border-white/10 p-3 text-xs text-[#334155] dark:text-zinc-300 leading-relaxed">
                      <span className="font-extrabold text-[#1E2238] dark:text-white">
                        Pembahasan:{' '}
                      </span>
                      {q.explanation_id}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    );
  }

  // ==================== 3. RUNNER SOAL TRYOUT (CBT / LATIHAN) ====================
  if (!currentQuestion) {
    return (
      <section className="space-y-4 pb-10">
        <button
          type="button"
          onClick={() => setActiveSetNumber(null)}
          className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Set</span>
        </button>
        <div className="bento-card rounded-3xl p-8 text-center text-sm text-[#64748B] dark:text-zinc-400">
          Tidak ada soal pada bagian yang dipilih.
        </div>
      </section>
    );
  }

  const answeredCount = activeQuestions.filter((q) => Boolean(answers[q.id])).length;
  const isFlagged = flaggedIds.includes(currentQuestion.id);
  const selectedKey = answers[currentQuestion.id];

  return (
    <section aria-label={`Runner ${activeSet.title}`} className="space-y-5 animate-fade-up pb-24">
      {/* Top Bar */}
      <div className="bento-card rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sticky top-3 z-20">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveSetNumber(null)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/15"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Daftar Set</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-[#1E2238] dark:text-white">
                {activeSet.title}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  currentQuestion.section === 'teori'
                    ? 'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300'
                    : 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                }`}
              >
                {currentQuestion.section === 'teori' ? (
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    Teori (学科)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Wrench className="w-3 h-3" />
                    Praktik (実技)
                  </span>
                )}
              </span>
            </div>
            <p className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
              Soal {currentIndex + 1} / {activeQuestions.length} · Terjawab {answeredCount}/{activeQuestions.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFurigana((v) => !v)}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              showFurigana
                ? 'bg-violet-50 dark:bg-violet-500/15 border-violet-200 dark:border-violet-400/30 text-violet-700 dark:text-violet-300'
                : 'bg-[#F6F7F9] dark:bg-white/5 border-[#E5E7EB] dark:border-white/12 text-[#64748B] dark:text-zinc-300'
            }`}
          >
            {showFurigana ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Furigana</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNavGrid((v) => !v)}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              showNavGrid
                ? 'bg-[#1E2238] dark:bg-white border-[#1E2238] text-white dark:text-[#1E2238]'
                : 'bg-[#F6F7F9] dark:bg-white/5 border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="font-mono-tabular">1–{activeQuestions.length}</span>
          </button>
        </div>
      </div>

      {/* Panel Navigasi Nomor 1-50 */}
      {showNavGrid && (
        <div className="bento-card rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span className="text-[#1E2238] dark:text-white">
              Navigasi Nomor Soal ({activeQuestions.length} Soal)
            </span>
            <div className="flex items-center gap-3 text-[11px] text-[#64748B] dark:text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Terjawab
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Ragu-ragu
              </span>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {activeQuestions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAns = Boolean(answers[q.id]);
              const isFl = flaggedIds.includes(q.id);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setShowNavGrid(false);
                  }}
                  className={`h-9 rounded-xl text-xs font-extrabold font-mono-tabular border transition-all relative ${
                    isCurrent
                      ? 'bg-[#6366F1] border-[#6366F1] text-white ring-2 ring-[#6366F1]/30'
                      : isAns
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-400/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-[#F6F7F9] dark:bg-white/5 border-[#E5E7EB] dark:border-white/10 text-[#1E2238] dark:text-zinc-200'
                  }`}
                >
                  {q.number}
                  {isFl && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 absolute -top-0.5 -right-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Question Card */}
      <div className="bento-card rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="px-3 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
            Soal No. {currentQuestion.number}
          </span>
          <button
            type="button"
            onClick={() => handleToggleFlag(currentQuestion.id)}
            className={`px-3 py-1 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              isFlagged
                ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-400/40 text-amber-700 dark:text-amber-300'
                : 'bg-[#F6F7F9] dark:bg-white/5 border-[#E5E7EB] dark:border-white/10 text-[#64748B] dark:text-zinc-400'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>{isFlagged ? 'Ditandai Ragu' : 'Ragu-ragu'}</span>
          </button>
        </div>

        {/* Gambar Teknis / Simbol jika ada */}
        {currentQuestion.image?.required && currentQuestion.image.src && (
          <div className="rounded-2xl bg-[#F8FAFC] dark:bg-white/5 border border-[#E5E7EB] dark:border-white/10 p-3 space-y-2">
            {!brokenImages[currentQuestion.id] ? (
              <div className="relative flex flex-col items-center">
                <img
                  src={currentQuestion.image.src}
                  alt={currentQuestion.image.caption || `Gambar soal ${currentQuestion.number}`}
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [currentQuestion.id]: true }))
                  }
                  className="max-h-72 w-auto rounded-xl object-contain"
                />
                <button
                  type="button"
                  onClick={() =>
                    setLightboxSrc({
                      src: currentQuestion.image!.src!,
                      caption: currentQuestion.image?.caption,
                    })
                  }
                  className="mt-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 shadow-sm hover:bg-[#F6F7F9]"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Perbesar Gambar</span>
                </button>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[#64748B] dark:text-zinc-400 flex flex-col items-center gap-1.5">
                <ImageIcon className="w-6 h-6 opacity-60" />
                <span>Gambar belum tersedia ({currentQuestion.image.src})</span>
              </div>
            )}
          </div>
        )}

        {/* Teks Soal */}
        <div className="space-y-2">
          <p className="font-jp text-lg sm:text-xl font-bold text-[#1E2238] dark:text-white leading-relaxed">
            {currentQuestion.question_jp}
          </p>
          {showFurigana && currentQuestion.furigana && (
            <p className="font-jp text-xs sm:text-sm text-[#64748B] dark:text-zinc-400 leading-relaxed">
              {currentQuestion.furigana}
            </p>
          )}
        </div>

        {/* Pilihan Jawaban */}
        <div className="space-y-2.5 pt-2">
          {currentQuestion.options.map((opt) => {
            const isSelected = selectedKey === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => handleSelectOption(currentQuestion.id, opt.key)}
                className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start gap-3 ${
                  isSelected
                    ? 'bg-[#6366F1]/8 dark:bg-[#6366F1]/20 border-[#6366F1] ring-1 ring-[#6366F1]'
                    : 'bg-white dark:bg-[#131722] border-[#E5E7EB] dark:border-white/12 hover:bg-[#F6F7F9] dark:hover:bg-white/5'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold font-mono-tabular shrink-0 mt-0.5 ${
                    isSelected
                      ? 'bg-[#6366F1] text-white'
                      : 'bg-[#F6F7F9] dark:bg-white/10 text-[#1E2238] dark:text-zinc-200'
                  }`}
                >
                  {opt.key}
                </span>
                <div className="space-y-0.5">
                  <p className="font-jp text-sm sm:text-base font-bold text-[#1E2238] dark:text-white">
                    {opt.label}
                  </p>
                  {showFurigana && opt.furigana && (
                    <p className="font-jp text-xs text-[#64748B] dark:text-zinc-400">
                      {opt.furigana}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="bento-card rounded-3xl p-3.5 sm:p-4 flex items-center justify-between gap-2 sticky bottom-3 z-20">
        <button
          type="button"
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
          className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#F6F7F9] dark:bg-white/10 text-xs font-bold text-[#1E2238] dark:text-white disabled:opacity-40 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Sebelumnya</span>
        </button>

        {currentIndex < activeQuestions.length - 1 ? (
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.min(activeQuestions.length - 1, i + 1))}
            className="min-h-[42px] px-5 py-2 rounded-2xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Berikutnya</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmitTryOut}
            className="min-h-[42px] px-5 py-2 rounded-2xl bg-[#FF4F38] hover:bg-[#E03D27] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Selesai &amp; Evaluasi</span>
          </button>
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-white dark:bg-[#131722] rounded-3xl p-4 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1E2238] dark:text-white">
                {lightboxSrc.caption || 'Pratinjau Gambar'}
              </span>
              <button
                type="button"
                onClick={() => setLightboxSrc(null)}
                className="p-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 text-[#1E2238] dark:text-white"
                aria-label="Tutup lightbox"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightboxSrc.src}
              alt={lightboxSrc.caption || 'Gambar diperbesar'}
              className="w-full max-h-[78vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}
    </section>
  );
};
