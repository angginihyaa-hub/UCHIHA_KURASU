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
  Factory,
  Image as ImageIcon,
  Languages,
  Layers,
  LayoutGrid,
  Lock,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Wrench,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import {
  MANUFACTURE_CHAPTERS,
  MANUFACTURE_COVER_URL,
  MANUFACTURE_KOTOBA_GROUPS,
  getKotobaSetKey,
  getManufactureCorrectIndex,
  getManufactureKotobaGroupFile,
  getManufactureKotobaSetQuestions,
  getManufactureOptionKey,
  getManufactureOptionLabel,
  getManufactureQuestions,
  isManufactureAnswerCorrect,
  loadManufactureKotobaProgress,
  loadManufactureProgress,
  randomizeManufactureQuestions,
  saveManufactureChapterScore,
  saveManufactureKotobaSetScore,
} from '../../data/manufacture';
import { api } from '../../lib/api';
import {
  buildManufactureWhatsappUrl,
  formatPercentDetail,
  nextManufactureWhatsappNo,
  triggerManufactureWhatsappAutoSend,
  type ManufactureWhatsappPayload,
} from '../../lib/whatsapp';
import type {
  ManufactureChapterMeta,
  ManufactureChapterProgress,
  ManufactureKotobaGroupMeta,
  ManufactureKotobaSetProgress,
  ManufactureQuestion,
  ManufactureSectionCategory,
} from '../../types/manufacture';
import { MenuLockButton } from '../MenuLockButton';
import { ManufactureKotobaFlashcardView } from './ManufactureKotobaFlashcardView';
import { ManufactureTryOutView } from './ManufactureTryOutView';

export interface ManufactureHubViewProps {
  onBack: () => void;
  studentName?: string;
  studentUsername?: string;
  isHost?: boolean;
  menuLocks?: Record<string, boolean>;
  lockBusyKey?: string | null;
  onToggleMenuLock?: (key: string) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
void OPTION_LETTERS;
const MANUFACTURE_KKM_PERCENT = 80;

export const ManufactureHubView: React.FC<ManufactureHubViewProps> = ({
  onBack,
  studentName,
  studentUsername,
  isHost,
  menuLocks = {},
  lockBusyKey,
  onToggleMenuLock,
}) => {
  void studentName;
  void studentUsername;
  const [progressMap, setProgressMap] = useState<Record<number, ManufactureChapterProgress>>(() =>
    loadManufactureProgress(),
  );
  const [kotobaProgressMap, setKotobaProgressMap] = useState<
    Record<string, ManufactureKotobaSetProgress>
  >(() => loadManufactureKotobaProgress());
  const [activeBab, setActiveBab] = useState<number | null>(null);
  const [activeMenu, setActiveMenu] = useState<
    ManufactureSectionCategory | 'flashcard' | 'tryout' | null
  >(null);
  const [activeKotobaGroupId, setActiveKotobaGroupId] = useState<string | null>(null);
  const [activeKotobaSetNum, setActiveKotobaSetNum] = useState<number | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showFurigana, setShowFurigana] = useState(true);
  const [showNavGrid, setShowNavGrid] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [syncStatus, setSyncStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [lockedAlert, setLockedAlert] = useState<string | null>(null);
  const [sessionStartedAt, setSessionStartedAt] = useState<number>(() => Date.now());
  const [whatsappPayload, setWhatsappPayload] = useState<ManufactureWhatsappPayload | null>(null);
  const [sessionSeed, setSessionSeed] = useState(0);

  const activeChapter: ManufactureChapterMeta | null = useMemo(
    () => MANUFACTURE_CHAPTERS.find((c) => c.bab === activeBab) || null,
    [activeBab],
  );

  const activeKotobaGroup: ManufactureKotobaGroupMeta | null = useMemo(
    () => MANUFACTURE_KOTOBA_GROUPS.find((g) => g.groupId === activeKotobaGroupId) || null,
    [activeKotobaGroupId],
  );

  const isKotobaSetSession = activeKotobaGroup !== null && activeKotobaSetNum !== null;

  const questions: ManufactureQuestion[] = useMemo(() => {
    if (activeKotobaGroupId !== null && activeKotobaSetNum !== null) {
      return randomizeManufactureQuestions(
        getManufactureKotobaSetQuestions(activeKotobaGroupId, activeKotobaSetNum),
      );
    }
    return activeBab !== null
      ? randomizeManufactureQuestions(getManufactureQuestions(activeBab))
      : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBab, activeKotobaGroupId, activeKotobaSetNum, sessionSeed]);

  const currentQuestion: ManufactureQuestion | null = questions[currentIndex] || null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeBab, activeKotobaGroupId, activeKotobaSetNum, submitted]);

  const startChapter = (bab: number) => {
    setActiveKotobaGroupId(null);
    setActiveKotobaSetNum(null);
    setActiveBab(bab);
    setCurrentIndex(0);
    setAnswers({});
    setSubmitted(false);
    setShowNavGrid(false);
    setLightboxSrc(null);
    setSyncStatus('idle');
    setSessionStartedAt(Date.now());
    setWhatsappPayload(null);
    setSessionSeed((s) => s + 1);
  };

  const openKotobaGroup = (groupId: string) => {
    setActiveBab(null);
    setActiveKotobaGroupId(groupId);
    setActiveKotobaSetNum(null);
    setSubmitted(false);
  };

  const startKotobaSet = (groupId: string, setNum: number) => {
    setActiveBab(null);
    setActiveKotobaGroupId(groupId);
    setActiveKotobaSetNum(setNum);
    setCurrentIndex(0);
    setAnswers({});
    setSubmitted(false);
    setShowNavGrid(false);
    setLightboxSrc(null);
    setSyncStatus('idle');
    setSessionStartedAt(Date.now());
    setWhatsappPayload(null);
    setSessionSeed((s) => s + 1);
  };

  const exitActiveSession = () => {
    if (isKotobaSetSession) {
      setActiveKotobaSetNum(null);
      setSubmitted(false);
    } else {
      setActiveBab(null);
      setSubmitted(false);
    }
  };

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
  };

  const handleSubmitQuiz = () => {
    if (questions.length === 0) return;
    let correctCount = 0;
    for (const q of questions) {
      if (isManufactureAnswerCorrect(q, answers[q.id])) {
        correctCount += 1;
      }
    }
    if (isKotobaSetSession && activeKotobaGroup && activeKotobaSetNum !== null) {
      const updatedKotoba = saveManufactureKotobaSetScore(
        activeKotobaGroup.groupId,
        activeKotobaSetNum,
        correctCount,
        questions.length,
      );
      setKotobaProgressMap(updatedKotoba);
      setSubmitted(true);
      setSyncStatus('sending');
      const durationSeconds = Math.max(1, Math.round((Date.now() - sessionStartedAt) / 1000));
      const exactPct = questions.length > 0 ? (correctCount / questions.length) * 100 : 0;
      const submittedAtIso = new Date().toISOString();
      const waPayload: ManufactureWhatsappPayload = {
        no: nextManufactureWhatsappNo(),
        durationSeconds,
        studentName: studentName || studentUsername || 'Peserta',
        studentUsername,
        kategoriShiken: `${activeKotobaGroup.titleId} (Set ${activeKotobaSetNum}/${activeKotobaGroup.totalSets})`,
        passed: exactPct >= MANUFACTURE_KKM_PERCENT,
        score: correctCount,
        maxScore: questions.length,
        submittedAt: submittedAtIso,
      };
      setWhatsappPayload(waPayload);
      triggerManufactureWhatsappAutoSend(waPayload);
      void api
        .submitManufactureScore({
          category: 'kotoba',
          bab: `${activeKotobaGroup.groupId}-set-${activeKotobaSetNum}`,
          title: `${activeKotobaGroup.titleId} (Set ${activeKotobaSetNum}/${activeKotobaGroup.totalSets})`,
          score: correctCount,
          maxScore: questions.length,
          kkm: MANUFACTURE_KKM_PERCENT,
          wrongCount: questions.length - correctCount,
          durationSeconds,
          submittedAt: submittedAtIso,
        })
        .then((res) => setSyncStatus(res.synced ? 'sent' : 'failed'))
        .catch(() => setSyncStatus('failed'));
      return;
    }
    if (!activeChapter) return;
    const updated = saveManufactureChapterScore(
      activeChapter.bab,
      correctCount,
      questions.length,
    );
    setProgressMap(updated);
    setSubmitted(true);
    setSyncStatus('sending');
    const durationSeconds = Math.max(1, Math.round((Date.now() - sessionStartedAt) / 1000));
    const exactPct = questions.length > 0 ? (correctCount / questions.length) * 100 : 0;
    const submittedAtIso = new Date().toISOString();
    const waPayload: ManufactureWhatsappPayload = {
      no: nextManufactureWhatsappNo(),
      durationSeconds,
      studentName: studentName || studentUsername || 'Peserta',
      studentUsername,
      kategoriShiken: `Bab ${activeChapter.bab} · ${activeChapter.title}`,
      passed: exactPct >= MANUFACTURE_KKM_PERCENT,
      score: correctCount,
      maxScore: questions.length,
      submittedAt: submittedAtIso,
    };
    setWhatsappPayload(waPayload);
    triggerManufactureWhatsappAutoSend(waPayload);
    void api
      .submitManufactureScore({
        category: activeChapter.section,
        bab: `Bab ${activeChapter.bab}`,
        title: `Bab ${activeChapter.bab} · ${activeChapter.title}`,
        score: correctCount,
        maxScore: questions.length,
        kkm: MANUFACTURE_KKM_PERCENT,
        wrongCount: questions.length - correctCount,
        durationSeconds,
        submittedAt: submittedAtIso,
      })
      .then((res) => setSyncStatus(res.synced ? 'sent' : 'failed'))
      .catch(() => setSyncStatus('failed'));
  };

  const totalChapterUnits =
    MANUFACTURE_CHAPTERS.length +
    MANUFACTURE_KOTOBA_GROUPS.reduce((sum, g) => sum + g.totalSets, 0);
  const totalAllQuestions =
    MANUFACTURE_CHAPTERS.reduce((sum, c) => sum + c.questionCount, 0) +
    MANUFACTURE_KOTOBA_GROUPS.reduce((sum, g) => sum + g.totalQuestions, 0);

  const totalPassedChapters =
    Object.values(progressMap).filter(
      (p) =>
        p.totalQuestions > 0 &&
        Math.round((p.bestScore / p.totalQuestions) * 100) >= MANUFACTURE_KKM_PERCENT,
    ).length +
    Object.values(kotobaProgressMap).filter(
      (p) =>
        p.totalQuestions > 0 &&
        Math.round((p.bestScore / p.totalQuestions) * 100) >= MANUFACTURE_KKM_PERCENT,
    ).length;

  const totalBestPoints =
    Object.values(progressMap).reduce((sum, p) => sum + p.bestScore, 0) +
    Object.values(kotobaProgressMap).reduce((sum, p) => sum + p.bestScore, 0);

  // ==================== 1C. SUB-SCREEN FLASHCARD KOTOBA ====================
  if (activeMenu === 'flashcard' && !isKotobaSetSession && activeBab === null) {
    return (
      <ManufactureKotobaFlashcardView
        onBack={() => setActiveMenu(null)}
        isHost={isHost}
        menuLocks={menuLocks}
        lockBusyKey={lockBusyKey}
        onToggleMenuLock={onToggleMenuLock}
      />
    );
  }

  // ==================== 1D. SUB-SCREEN TRYOUT ====================
  const isTryoutLocked = menuLocks['manufacture:tryout'] ?? true;
  if (activeMenu === 'tryout' && !isKotobaSetSession && activeBab === null && (isHost || !isTryoutLocked)) {
    return (
      <ManufactureTryOutView
        onBack={() => setActiveMenu(null)}
        studentName={studentName}
        studentUsername={studentUsername}
        isHost={isHost}
        menuLocks={menuLocks}
        lockBusyKey={lockBusyKey}
        onToggleMenuLock={onToggleMenuLock}
      />
    );
  }

  // ==================== 1B. SUB-SCREEN PILIH SET KOTOBA (SET 1 / 5 s.d. SET 5 / 5) ====================
  if (activeKotobaGroup && activeKotobaSetNum === null) {
    const groupFile = getManufactureKotobaGroupFile(activeKotobaGroup.groupId);
    const sets = groupFile?.sets || [];
    const passedSetCount = sets.filter((s) => {
      const p = kotobaProgressMap[getKotobaSetKey(activeKotobaGroup.groupId, s.set)];
      return (
        p &&
        p.totalQuestions > 0 &&
        Math.round((p.bestScore / p.totalQuestions) * 100) >= MANUFACTURE_KKM_PERCENT
      );
    }).length;

    return (
      <section aria-label="Pilih Set Soal Kotoba Manufacture" className="space-y-5 animate-fade-up pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveKotobaGroupId(null)}
            className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Soal Kotoba</span>
          </button>

          <span className="px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold font-mono-tabular">
            Set Lulus: {passedSetCount} / {activeKotobaGroup.totalSets} (KKM {MANUFACTURE_KKM_PERCENT}%)
          </span>
        </div>

        <div className="bento-card rounded-3xl p-5 sm:p-7 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full border text-xs font-extrabold font-mono-tabular ${activeKotobaGroup.accentBg} ${activeKotobaGroup.accentBorder} ${activeKotobaGroup.accentText}`}
            >
              {activeKotobaGroup.chaptersLabel}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 text-xs font-bold font-mono-tabular">
              {activeKotobaGroup.totalSets} Set · {activeKotobaGroup.totalQuestions} Soal
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1E2238] dark:text-white">
            {activeKotobaGroup.titleId}
          </h1>
          <p className="font-jp text-sm font-semibold text-[#64748B] dark:text-zinc-400">
            {activeKotobaGroup.titleJp} · {activeKotobaGroup.questionsPerSet} Soal per Set
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sets.map((s) => {
            const prog = kotobaProgressMap[getKotobaSetKey(activeKotobaGroup.groupId, s.set)];
            const bestPct =
              prog && prog.totalQuestions > 0
                ? Math.round((prog.bestScore / prog.totalQuestions) * 100)
                : 0;
            const passed = prog ? bestPct >= MANUFACTURE_KKM_PERCENT : false;
            const breakdownText = Object.entries(s.breakdown || {})
              .map(([k, v]) => `${k.replace(/^bab/i, 'Bab ')}: ${v} soal`)
              .join(' · ');

            return (
              <div
                key={s.set}
                role="button"
                tabIndex={0}
                onClick={() => {
                  const setLockKey = `manufacture:kotoba-set:${activeKotobaGroup.groupId}:${s.set}`;
                  if (!isHost && menuLocks[setLockKey]) {
                    setLockedAlert(`Latihan Kotoba ${activeKotobaGroup.chaptersLabel} Set ${s.set} sedang dikunci oleh Admin.`);
                    return;
                  }
                  startKotobaSet(activeKotobaGroup.groupId, s.set);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const setLockKey = `manufacture:kotoba-set:${activeKotobaGroup.groupId}:${s.set}`;
                    if (!isHost && menuLocks[setLockKey]) {
                      setLockedAlert(`Latihan Kotoba ${activeKotobaGroup.chaptersLabel} Set ${s.set} sedang dikunci oleh Admin.`);
                      return;
                    }
                    startKotobaSet(activeKotobaGroup.groupId, s.set);
                  }
                }}
                className={`group cursor-pointer bento-card-interactive rounded-3xl p-5 text-left flex flex-col justify-between gap-4 ${
                  !isHost && menuLocks[`manufacture:kotoba-set:${activeKotobaGroup.groupId}:${s.set}`]
                    ? 'opacity-75'
                    : ''
                }`}
              >
                <div className="space-y-2.5 w-full">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-3 py-1 rounded-full border text-xs font-extrabold font-mono-tabular ${activeKotobaGroup.accentBg} ${activeKotobaGroup.accentBorder} ${activeKotobaGroup.accentText}`}
                    >
                      {s.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {onToggleMenuLock && (
                        <MenuLockButton
                          isHost={isHost}
                          locked={Boolean(menuLocks[`manufacture:kotoba-set:${activeKotobaGroup.groupId}:${s.set}`])}
                          busy={lockBusyKey === `manufacture:kotoba-set:${activeKotobaGroup.groupId}:${s.set}`}
                          onToggle={() =>
                            onToggleMenuLock(`manufacture:kotoba-set:${activeKotobaGroup.groupId}:${s.set}`)
                          }
                        />
                      )}
                      {!isHost && menuLocks[`manufacture:kotoba-set:${activeKotobaGroup.groupId}:${s.set}`] ? (
                        <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-amber-700 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>Terkunci</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 text-[11px] font-bold font-mono-tabular">
                          {s.questions.length} Soal
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-extrabold text-[#1E2238] dark:text-white">
                      Latihan Kotoba {activeKotobaGroup.chaptersLabel} — Set {s.set}
                    </h2>
                    {breakdownText && (
                      <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-1">
                        Komposisi: {breakdownText}
                      </p>
                    )}
                  </div>
                </div>

                <div className="w-full pt-3 border-t border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between gap-2 text-xs font-bold">
                  <div>
                    {prog ? (
                      <span
                        className={`px-2 py-0.5 rounded-full border font-mono-tabular text-[11px] ${
                          passed
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {passed ? 'Lulus' : 'Belum KKM'} · {prog.bestScore}/{prog.totalQuestions} ({bestPct}%)
                      </span>
                    ) : (
                      <span className="text-[#64748B] dark:text-zinc-400">Pilihan Ganda</span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[#FF4F38] group-hover:translate-x-0.5 transition-transform">
                    <span>Mulai</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // ==================== 1. DASHBOARD SUB-BAB (3 GRID: SOAL TEORI, SOAL PRAKTIK, SOAL KOTOBA) ====================
  if ((activeBab === null || !activeChapter) && !isKotobaSetSession) {
    const teoriChapters = MANUFACTURE_CHAPTERS.filter((c) => c.section === 'teori');
    const praktikChapters = MANUFACTURE_CHAPTERS.filter((c) => c.section === 'praktik');
    const kotobaChapters = MANUFACTURE_CHAPTERS.filter((c) => c.section === 'kotoba');
    const teoriTotalQuestions = teoriChapters.reduce((sum, c) => sum + c.questionCount, 0);
    const praktikTotalQuestions = praktikChapters.reduce((sum, c) => sum + c.questionCount, 0);
    const kotobaTotalQuestions =
      kotobaChapters.reduce((sum, c) => sum + c.questionCount, 0) +
      MANUFACTURE_KOTOBA_GROUPS.reduce((sum, g) => sum + g.totalQuestions, 0);
    const kotobaUnitCount =
      kotobaChapters.length + MANUFACTURE_KOTOBA_GROUPS.length;
    const kotobaFlashcardCount = MANUFACTURE_KOTOBA_GROUPS.reduce(
      (sum, g) => sum + g.totalQuestions,
      0,
    );

    const renderChapterCard = (ch: ManufactureChapterMeta) => {
      const prog = progressMap[ch.bab];
      const babLockKey = `manufacture:bab:${ch.bab}`;
      const isLocked = Boolean(menuLocks[babLockKey]);
      return (
        <div
          key={ch.bab}
          role="button"
          tabIndex={0}
          onClick={() => {
            if (!isHost && isLocked) {
              setLockedAlert(`Materi Bab ${ch.bab} (${ch.title}) sedang dikunci oleh Admin.`);
              return;
            }
            startChapter(ch.bab);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (!isHost && isLocked) {
                setLockedAlert(`Materi Bab ${ch.bab} (${ch.title}) sedang dikunci oleh Admin.`);
                return;
              }
              startChapter(ch.bab);
            }
          }}
          className={`group cursor-pointer bento-card-interactive rounded-3xl p-5 text-left flex flex-col justify-between gap-4 ${
            !isHost && isLocked ? 'opacity-75' : ''
          }`}
        >
          <div className="space-y-3 w-full">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`px-3 py-1 rounded-full border text-xs font-extrabold font-mono-tabular ${ch.accentBg} ${ch.accentBorder} ${ch.accentText}`}
              >
                Bab {ch.bab}
              </span>
              <div className="flex items-center gap-1.5">
                {onToggleMenuLock && (
                  <MenuLockButton
                    isHost={isHost}
                    locked={isLocked}
                    busy={lockBusyKey === babLockKey}
                    onToggle={() => onToggleMenuLock(babLockKey)}
                  />
                )}
                {!isHost && isLocked ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
                    <Lock className="w-3 h-3" />
                    <span>Terkunci</span>
                  </span>
                ) : (
                  <>
                    {ch.hasImages && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-50 dark:bg-purple-500/15 border border-purple-200 dark:border-purple-400/30 text-purple-700 dark:text-purple-300 text-[11px] font-bold">
                        <ImageIcon className="w-3 h-3" />
                        <span>Bergambar</span>
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 text-[11px] font-bold font-mono-tabular">
                      {ch.questionCount} Soal
                    </span>
                  </>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white leading-snug">
                {ch.title}
              </h3>
              <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-1 line-clamp-2">
                {ch.subtitle}
              </p>
            </div>
          </div>

          <div className="w-full pt-3 border-t border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2">
              <span className="text-[#64748B] dark:text-zinc-400">
                {ch.questionTypeLabel}
              </span>
              {prog && (() => {
                const bestPct =
                  prog.totalQuestions > 0
                    ? Math.round((prog.bestScore / prog.totalQuestions) * 100)
                    : 0;
                const passed = bestPct >= MANUFACTURE_KKM_PERCENT;
                return (
                  <span
                    className={`px-2 py-0.5 rounded-full border font-mono-tabular text-[11px] ${
                      passed
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {passed ? 'Lulus' : 'Belum KKM'} · {prog.bestScore}/{prog.totalQuestions} ({bestPct}%)
                  </span>
                );
              })()}
            </div>
            <span className="inline-flex items-center gap-1 text-[#FF4F38] group-hover:translate-x-0.5 transition-transform">
              <span>Mulai</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      );
    };

    if (activeMenu === 'teori' || activeMenu === 'praktik' || activeMenu === 'kotoba') {
      const sectionMeta =
        activeMenu === 'teori'
          ? {
              title: 'SOAL TEORI',
              subtitle: '学科 · Pengetahuan Dasar, Keselamatan Kerja & Mutu',
              badge: `${teoriChapters.length} Bab · ${teoriTotalQuestions} Soal`,
              iconBg: 'bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-400/30 text-orange-600 dark:text-orange-300',
              pill: 'bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-400/30 text-orange-700 dark:text-orange-300',
              Icon: BookOpen,
            }
          : activeMenu === 'praktik'
          ? {
              title: 'SOAL PRAKTIK',
              subtitle: '実技 · Prosedur Kerja, Soal Bergambar & Kategori Bidang Khusus',
              badge: `${praktikChapters.length} Bab · ${praktikTotalQuestions} Soal`,
              iconBg: 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-400/30 text-indigo-600 dark:text-indigo-300',
              pill: 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-400/30 text-indigo-700 dark:text-indigo-300',
              Icon: Wrench,
            }
          : {
              title: 'SOAL KOTOBA',
              subtitle: 'ことば · Kosakata Pabrik Bab 1–10 & Bahasa Jepang di Pabrik',
              badge: `${kotobaUnitCount} Paket · ${kotobaTotalQuestions} Soal`,
              iconBg: 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-400/30 text-rose-600 dark:text-rose-300',
              pill: 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300',
              Icon: Languages,
            };
      const SectionIcon = sectionMeta.Icon;

      return (
        <section aria-label={sectionMeta.title} className="space-y-5 animate-fade-up pb-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveMenu(null)}
              className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Menu Manufacture</span>
            </button>

            <span className={`px-3 py-1.5 rounded-full border text-xs font-extrabold font-mono-tabular ${sectionMeta.pill}`}>
              {sectionMeta.badge}
            </span>
          </div>

          <div className="bento-card rounded-3xl p-5 sm:p-6 flex items-center gap-3.5">
            <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${sectionMeta.iconBg}`}>
              <SectionIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                {sectionMeta.title}
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400">
                {sectionMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeMenu === 'teori' && teoriChapters.map(renderChapterCard)}
            {activeMenu === 'praktik' && praktikChapters.map(renderChapterCard)}
            {activeMenu === 'kotoba' && (
              <>
                {MANUFACTURE_KOTOBA_GROUPS.map((grp) => {
                  const passedSets = Array.from({ length: grp.totalSets }, (_, idx) => idx + 1).filter(
                    (setNo) => {
                      const p = kotobaProgressMap[getKotobaSetKey(grp.groupId, setNo)];
                      return (
                        p &&
                        p.totalQuestions > 0 &&
                        Math.round((p.bestScore / p.totalQuestions) * 100) >= MANUFACTURE_KKM_PERCENT
                      );
                    },
                  ).length;

                  const grpLockKey = `manufacture:kotoba-group:${grp.groupId}`;
                  const grpLocked = Boolean(menuLocks[grpLockKey]);
                  return (
                    <div
                      key={grp.groupId}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (!isHost && grpLocked) {
                          setLockedAlert(`Paket ${grp.titleId} sedang dikunci oleh Admin.`);
                          return;
                        }
                        openKotobaGroup(grp.groupId);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (!isHost && grpLocked) {
                            setLockedAlert(`Paket ${grp.titleId} sedang dikunci oleh Admin.`);
                            return;
                          }
                          openKotobaGroup(grp.groupId);
                        }
                      }}
                      className={`group cursor-pointer bento-card-interactive rounded-3xl p-5 text-left flex flex-col justify-between gap-4 ${
                        !isHost && grpLocked ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="space-y-3 w-full">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-3 py-1 rounded-full border text-xs font-extrabold font-mono-tabular ${grp.accentBg} ${grp.accentBorder} ${grp.accentText}`}
                          >
                            {grp.chaptersLabel}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {onToggleMenuLock && (
                              <MenuLockButton
                                isHost={isHost}
                                locked={grpLocked}
                                busy={lockBusyKey === grpLockKey}
                                onToggle={() => onToggleMenuLock(grpLockKey)}
                              />
                            )}
                            {!isHost && grpLocked ? (
                              <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-amber-700 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1">
                                <Lock className="w-3 h-3" />
                                <span>Terkunci</span>
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 text-[11px] font-bold font-mono-tabular">
                                {grp.totalSets} Set · {grp.totalQuestions} Soal
                              </span>
                            )}
                          </div>
                        </div>

                        <div>
                          <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white leading-snug">
                            {grp.titleId}
                          </h3>
                          <p className="font-jp text-xs text-[#64748B] dark:text-zinc-400 mt-1 line-clamp-2">
                            {grp.titleJp} ({grp.questionsPerSet} soal/set)
                          </p>
                        </div>
                      </div>

                      <div className="w-full pt-3 border-t border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between gap-2 text-xs font-bold">
                        <div className="flex items-center gap-2">
                          {passedSets > 0 ? (
                            <span className="px-2 py-0.5 rounded-full border bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300 font-mono-tabular text-[11px]">
                              Lulus {passedSets}/{grp.totalSets} Set
                            </span>
                          ) : (
                            <span className="text-[#64748B] dark:text-zinc-400">
                              Pilih Set 1–{grp.totalSets}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[#FF4F38] group-hover:translate-x-0.5 transition-transform">
                          <span>Pilih Set</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  );
                })}
                {kotobaChapters.map(renderChapterCard)}
              </>
            )}
          </div>
        </section>
      );
    }

    return (
      <section aria-label="Menu Manufacture SSW" className="space-y-5 animate-fade-up pb-10">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Beranda</span>
          </button>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-400/30 text-orange-700 dark:text-orange-300 text-xs font-extrabold">
            <Factory className="w-3.5 h-3.5" />
            <span>SSW Manufaktur · 特定技能1号</span>
          </div>
        </div>

        {/* Hero Cover Card */}
        <div className="bento-card rounded-3xl overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-5 relative bg-orange-50 dark:bg-[#181C2A] flex items-center justify-center p-3 sm:p-4">
              <img
                src={MANUFACTURE_COVER_URL}
                alt="SSW Manufaktur - Anggi Sensei"
                className="w-full h-auto max-h-[420px] object-contain rounded-2xl"
              />
            </div>

            <div className="md:col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF7ED] dark:bg-orange-500/15 border border-[#FED7AA] dark:border-orange-400/30 text-[#C2410C] dark:text-orange-300 text-[11px] font-extrabold">
                    <Wrench className="w-3 h-3" />
                    <span>MANUFACTURE</span>
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 text-[11px] font-bold font-mono-tabular">
                    3 Kategori · {totalAllQuestions} Soal
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold font-mono-tabular">
                    KKM {MANUFACTURE_KKM_PERCENT}%
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                  Latihan Soal SSW Manufaktur
                </h1>
                <p className="font-jp text-sm font-semibold text-[#64748B] dark:text-zinc-400">
                  工業製品製造業 対策問題集 · Kurikulum JAIM · アンギ先生
                </p>
              </div>

              {/* Overview Strip */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="rounded-2xl bg-[#F6F7F9] dark:bg-white/5 border border-[#E5E7EB] dark:border-white/10 p-3">
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-zinc-400">
                    Total Soal
                  </div>
                  <div className="text-lg font-extrabold text-[#1E2238] dark:text-white font-mono-tabular">
                    {totalAllQuestions}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#F6F7F9] dark:bg-white/5 border border-[#E5E7EB] dark:border-white/10 p-3">
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-zinc-400">
                    Lulus (≥{MANUFACTURE_KKM_PERCENT}%)
                  </div>
                  <div className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 font-mono-tabular">
                    {totalPassedChapters} / {totalChapterUnits}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#F6F7F9] dark:bg-white/5 border border-[#E5E7EB] dark:border-white/10 p-3">
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-zinc-400">
                    Skor Terbaik
                  </div>
                  <div className="text-lg font-extrabold text-[#FF4F38] font-mono-tabular">
                    {totalBestPoints} pt
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Menu Grid: Soal Teori, Soal Praktik, Soal Kotoba & Flashcard Kotoba */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* 1. SOAL TEORI */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (!isHost && menuLocks['manufacture:teori']) {
                setLockedAlert('Menu SOAL TEORI saat ini dikunci oleh Admin.');
                return;
              }
              setActiveMenu('teori');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isHost && menuLocks['manufacture:teori']) {
                  setLockedAlert('Menu SOAL TEORI saat ini dikunci oleh Admin.');
                  return;
                }
                setActiveMenu('teori');
              }
            }}
            className={`group cursor-pointer bento-card-interactive rounded-3xl p-5 sm:p-6 text-left flex flex-col justify-between gap-5 ${
              !isHost && menuLocks['manufacture:teori'] ? 'opacity-75' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3 w-full">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-400/30 text-orange-600 dark:text-orange-300 flex items-center justify-center shrink-0">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="flex items-center gap-1.5">
                {onToggleMenuLock && (
                  <MenuLockButton
                    isHost={isHost}
                    locked={Boolean(menuLocks['manufacture:teori'])}
                    busy={lockBusyKey === 'manufacture:teori'}
                    onToggle={() => onToggleMenuLock('manufacture:teori')}
                  />
                )}
                {!isHost && menuLocks['manufacture:teori'] ? (
                  <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-amber-700 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Terkunci</span>
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-400/30 text-orange-700 dark:text-orange-300 text-xs font-extrabold font-mono-tabular">
                    {teoriChapters.length} Bab · {teoriTotalQuestions} Soal
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                SOAL TEORI
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400">
                学科 · Pengetahuan Dasar, Keselamatan Kerja &amp; Mutu (Bab 5, 6, 11)
              </p>
            </div>

            <div className="w-full pt-3 border-t border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between text-xs font-bold text-orange-600 dark:text-orange-300">
              <span>Buka Daftar Soal Teori</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* 2. SOAL PRAKTIK */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (!isHost && menuLocks['manufacture:praktik']) {
                setLockedAlert('Menu SOAL PRAKTIK saat ini dikunci oleh Admin.');
                return;
              }
              setActiveMenu('praktik');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isHost && menuLocks['manufacture:praktik']) {
                  setLockedAlert('Menu SOAL PRAKTIK saat ini dikunci oleh Admin.');
                  return;
                }
                setActiveMenu('praktik');
              }
            }}
            className={`group cursor-pointer bento-card-interactive rounded-3xl p-5 sm:p-6 text-left flex flex-col justify-between gap-5 ${
              !isHost && menuLocks['manufacture:praktik'] ? 'opacity-75' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3 w-full">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-400/30 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                <Wrench className="w-6 h-6" />
              </div>
              <div className="flex items-center gap-1.5">
                {onToggleMenuLock && (
                  <MenuLockButton
                    isHost={isHost}
                    locked={Boolean(menuLocks['manufacture:praktik'])}
                    busy={lockBusyKey === 'manufacture:praktik'}
                    onToggle={() => onToggleMenuLock('manufacture:praktik')}
                  />
                )}
                {!isHost && menuLocks['manufacture:praktik'] ? (
                  <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-amber-700 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Terkunci</span>
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-400/30 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold font-mono-tabular">
                    {praktikChapters.length} Bab · {praktikTotalQuestions} Soal
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                SOAL PRAKTIK
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400">
                実技 · Prosedur Kerja, Soal Bergambar &amp; Bidang Khusus (Bab 7, 8, 12, 14, 16)
              </p>
            </div>

            <div className="w-full pt-3 border-t border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-300">
              <span>Buka Daftar Soal Praktik</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* 3. SOAL KOTOBA */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (!isHost && menuLocks['manufacture:kotoba']) {
                setLockedAlert('Menu SOAL KOTOBA saat ini dikunci oleh Admin.');
                return;
              }
              setActiveMenu('kotoba');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isHost && menuLocks['manufacture:kotoba']) {
                  setLockedAlert('Menu SOAL KOTOBA saat ini dikunci oleh Admin.');
                  return;
                }
                setActiveMenu('kotoba');
              }
            }}
            className={`group cursor-pointer bento-card-interactive rounded-3xl p-5 sm:p-6 text-left flex flex-col justify-between gap-5 ${
              !isHost && menuLocks['manufacture:kotoba'] ? 'opacity-75' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3 w-full">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
                <Languages className="w-6 h-6" />
              </div>
              <div className="flex items-center gap-1.5">
                {onToggleMenuLock && (
                  <MenuLockButton
                    isHost={isHost}
                    locked={Boolean(menuLocks['manufacture:kotoba'])}
                    busy={lockBusyKey === 'manufacture:kotoba'}
                    onToggle={() => onToggleMenuLock('manufacture:kotoba')}
                  />
                )}
                {!isHost && menuLocks['manufacture:kotoba'] ? (
                  <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-amber-700 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Terkunci</span>
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300 text-xs font-extrabold font-mono-tabular">
                    {kotobaUnitCount} Paket · {kotobaTotalQuestions} Soal
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                SOAL KOTOBA
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400">
                ことば · Latihan Soal Kosakata Pabrik Bab 1–10 &amp; Bahasa Jepang di Pabrik
              </p>
            </div>

            <div className="w-full pt-3 border-t border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between text-xs font-bold text-rose-600 dark:text-rose-300">
              <span>Buka Daftar Soal Kotoba</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* 4. FLASHCARD KOTOBA */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (!isHost && menuLocks['manufacture:flashcard']) {
                setLockedAlert('Menu FLASHCARD KOTOBA saat ini dikunci oleh Admin.');
                return;
              }
              setActiveMenu('flashcard');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isHost && menuLocks['manufacture:flashcard']) {
                  setLockedAlert('Menu FLASHCARD KOTOBA saat ini dikunci oleh Admin.');
                  return;
                }
                setActiveMenu('flashcard');
              }
            }}
            className={`group cursor-pointer bento-card-interactive rounded-3xl p-5 sm:p-6 text-left flex flex-col justify-between gap-5 ${
              !isHost && menuLocks['manufacture:flashcard'] ? 'opacity-75' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3 w-full">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-400/30 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0">
                <Layers className="w-6 h-6" />
              </div>
              <div className="flex items-center gap-1.5">
                {onToggleMenuLock && (
                  <MenuLockButton
                    isHost={isHost}
                    locked={Boolean(menuLocks['manufacture:flashcard'])}
                    busy={lockBusyKey === 'manufacture:flashcard'}
                    onToggle={() => onToggleMenuLock('manufacture:flashcard')}
                  />
                )}
                {!isHost && menuLocks['manufacture:flashcard'] ? (
                  <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-amber-700 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Terkunci</span>
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-400/30 text-teal-700 dark:text-teal-300 text-xs font-extrabold font-mono-tabular">
                    {MANUFACTURE_KOTOBA_GROUPS.length} Kelompok · {kotobaFlashcardCount} Kartu
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                FLASHCARD KOTOBA
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400">
                カード · Kartu Balik Hafalan Kosakata Manufaktur Bab 1–10 agar cepat hafal
              </p>
            </div>

            <div className="w-full pt-3 border-t border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between text-xs font-bold text-teal-600 dark:text-teal-300">
              <span>Mulai Hafalan Flashcard</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* 5. TRYOUT */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (!isHost && isTryoutLocked) {
                setLockedAlert('Menu TRYOUT saat ini dikunci oleh Admin.');
                return;
              }
              setActiveMenu('tryout');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isHost && isTryoutLocked) {
                  setLockedAlert('Menu TRYOUT saat ini dikunci oleh Admin.');
                  return;
                }
                setActiveMenu('tryout');
              }
            }}
            className={`group cursor-pointer bento-card-interactive rounded-3xl p-5 sm:p-6 text-left flex flex-col justify-between gap-5 sm:col-span-2 ${
              !isHost && isTryoutLocked ? 'opacity-75' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3 w-full">
              <div className="w-12 h-12 rounded-2xl bg-violet-50 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-400/30 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <div className="flex items-center gap-1.5">
                {onToggleMenuLock && (
                  <MenuLockButton
                    isHost={isHost}
                    locked={isTryoutLocked}
                    busy={lockBusyKey === 'manufacture:tryout'}
                    onToggle={() => onToggleMenuLock('manufacture:tryout')}
                  />
                )}
                {!isHost && isTryoutLocked ? (
                  <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-amber-700 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Terkunci</span>
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-400/30 text-violet-700 dark:text-violet-300 text-xs font-extrabold font-mono-tabular">
                    20 Set · 50 Soal / Set
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                TRYOUT
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400">
                模擬試験 · Simulasi Try Out Resmi SSW Manufaktur Set 1–20 (40 Teori + 10 Praktik)
              </p>
            </div>

            <div className="w-full pt-3 border-t border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between text-xs font-bold text-violet-600 dark:text-violet-300">
              <span>Buka Daftar 20 Set Try Out</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>

        {lockedAlert && (
          <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
            <div className="w-full max-w-sm bento-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-[#1E2238] dark:text-white">{lockedAlert}</p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setLockedAlert(null)}
                  className="px-4 py-2 rounded-xl bento-cta text-xs font-bold"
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

  const sessionBadgeText = isKotobaSetSession && activeKotobaGroup
    ? `${activeKotobaGroup.chaptersLabel} · Set ${activeKotobaSetNum} / ${activeKotobaGroup.totalSets}`
    : activeChapter
    ? `Bab ${activeChapter.bab} · ${activeChapter.title}`
    : '';
  const sessionShortLabel = isKotobaSetSession && activeKotobaGroup
    ? `${activeKotobaGroup.chaptersLabel} · Set ${activeKotobaSetNum}`
    : activeChapter
    ? `Bab ${activeChapter.bab}`
    : 'Kembali';
  const sessionTitleText = isKotobaSetSession && activeKotobaGroup
    ? activeKotobaGroup.titleId
    : activeChapter?.title || '';
  const sessionAccentClasses = isKotobaSetSession && activeKotobaGroup
    ? `${activeKotobaGroup.accentBg} ${activeKotobaGroup.accentBorder} ${activeKotobaGroup.accentText}`
    : activeChapter
    ? `${activeChapter.accentBg} ${activeChapter.accentBorder} ${activeChapter.accentText}`
    : '';

  // ==================== 2. HASIL & PEMBAHASAN SKOR AKHIR ====================
  if (submitted) {
    let correctCount = 0;
    const wrongQuestions: Array<{
      q: ManufactureQuestion;
      userIdx: number | undefined;
      correctIdx: number;
    }> = [];

    for (const q of questions) {
      const userIdx = answers[q.id];
      const correctIdx = getManufactureCorrectIndex(q);
      if (userIdx === correctIdx) {
        correctCount += 1;
      } else {
        wrongQuestions.push({ q, userIdx, correctIdx });
      }
    }

    const totalPoints = correctCount; // 1 soal benar = 1 poin (bilangan bulat)
    const maxPoints = questions.length;
    const wrongCount = wrongQuestions.length;
    const scorePct = formatPercentDetail(totalPoints, maxPoints);
    const exactScorePct = maxPoints > 0 ? (totalPoints / maxPoints) * 100 : 0;
    const kkmMinPoints = Math.ceil((maxPoints * MANUFACTURE_KKM_PERCENT) / 100);
    const isPassed = maxPoints > 0 && exactScorePct >= MANUFACTURE_KKM_PERCENT;

    return (
      <section aria-label="Hasil Kuis Manufacture" className="space-y-5 animate-fade-up pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={exitActiveSession}
            className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isKotobaSetSession ? 'Daftar Set Kotoba' : 'Menu Manufacture'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFurigana((v) => !v)}
            className={`min-h-[40px] px-3.5 py-2 rounded-2xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              showFurigana
                ? 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-400/35 text-indigo-700 dark:text-indigo-200'
                : 'bg-white dark:bg-[#131722] border-[#E5E7EB] dark:border-white/12 text-[#64748B] dark:text-zinc-300'
            }`}
          >
            {showFurigana ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>Furigana: {showFurigana ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* Score Summary Card */}
        <div className="bento-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-extrabold font-mono-tabular ${sessionAccentClasses}`}
              >
                {sessionBadgeText}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E2238] dark:text-white pt-1">
                Ringkasan Skor Latihan
              </h1>
              <p className="text-xs text-[#64748B] dark:text-zinc-400">
                Penilaian bilangan bulat: 1 soal benar = 1 poin · KKM {MANUFACTURE_KKM_PERCENT}% (min. {kkmMinPoints}/{maxPoints} poin).
              </p>
            </div>

            <div
              className={`rounded-3xl px-6 py-4 text-center shrink-0 border ${
                isPassed
                  ? 'bg-emerald-600 dark:bg-emerald-600/90 border-emerald-500 text-white'
                  : 'bg-[#1E2238] dark:bg-white/10 border-rose-400/40 text-white'
              }`}
            >
              <div className="text-[11px] uppercase tracking-wider text-white/85 font-bold">
                Total Poin · {scorePct}%
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold font-mono-tabular mt-0.5">
                {totalPoints}{' '}
                <span className="text-lg font-bold text-white/80">/ {maxPoints}</span>
              </div>
              <div className="mt-1 inline-block rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                {isPassed
                  ? `Lulus KKM ${MANUFACTURE_KKM_PERCENT}%`
                  : `Belum Lulus (KKM ${MANUFACTURE_KKM_PERCENT}%)`}
              </div>
            </div>
          </div>

          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
              isPassed
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-800 dark:text-emerald-200'
                : 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30 text-amber-800 dark:text-amber-200'
            }`}
          >
            {isPassed ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <span>
              {isPassed
                ? `Selamat! Skor ${scorePct}% (${totalPoints}/${maxPoints}) telah mencapai KKM ${MANUFACTURE_KKM_PERCENT}%.`
                : `Skor ${scorePct}% (${totalPoints}/${maxPoints}) belum mencapai KKM ${MANUFACTURE_KKM_PERCENT}%. Minimal ${kkmMinPoints} jawaban benar untuk lulus.`}
            </span>
          </div>

          {syncStatus !== 'idle' && (
            <div className="text-[11px] font-semibold text-[#64748B] dark:text-zinc-400 flex items-center gap-1.5">
              <span>
                {syncStatus === 'sending'
                  ? 'Mengirim hasil nilai ke rekap...'
                  : syncStatus === 'sent'
                  ? 'Hasil nilai terkirim ke rekap Google Sheet ✓'
                  : 'Nilai tersimpan lokal (gagal mengirim ke rekap Google Sheet).'}
              </span>
            </div>
          )}

          {whatsappPayload && (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildManufactureWhatsappUrl(whatsappPayload)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Kirim Hasil ke WhatsApp (+6281287386016)</span>
              </a>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 p-3.5">
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Jawaban Benar</span>
              </div>
              <div className="text-2xl font-extrabold text-emerald-800 dark:text-emerald-200 font-mono-tabular mt-1">
                {correctCount} Poin
              </div>
            </div>

            <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 p-3.5">
              <div className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <XCircle className="w-4 h-4" />
                <span>Jawaban Salah / Kosong</span>
              </div>
              <div className="text-2xl font-extrabold text-rose-800 dark:text-rose-200 font-mono-tabular mt-1">
                {wrongCount} Soal
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isKotobaSetSession && activeKotobaGroup && activeKotobaSetNum !== null) {
                    startKotobaSet(activeKotobaGroup.groupId, activeKotobaSetNum);
                  } else if (activeChapter) {
                    startChapter(activeChapter.bab);
                  }
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#FF4F38] hover:bg-[#e5432e] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {isKotobaSetSession
                    ? `Ulangi Set ${activeKotobaSetNum}`
                    : `Ulangi Bab ${activeChapter?.bab ?? ''}`}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Pembahasan Soal yang Dijawab Salah */}
        {wrongQuestions.length === 0 ? (
          <div className="bento-card rounded-3xl p-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto">
              <Award className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
              Sempurna! Semua Soal Dijawab Benar ({totalPoints}/{maxPoints})
            </h2>
            <p className="text-xs text-[#64748B] dark:text-zinc-400">
              Tidak ada soal yang salah pada percobaan ini. Mantap, lanjutkan ke bab berikutnya!
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2 px-1">
              <Sparkles className="w-4 h-4 text-[#FF4F38]" />
              <h2 className="text-base font-extrabold text-[#1E2238] dark:text-white">
                Pembahasan & Terjemahan Soal yang Salah ({wrongQuestions.length} Soal)
              </h2>
            </div>

            {wrongQuestions.map(({ q, userIdx, correctIdx }) => (
              <article key={q.id} className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300 text-xs font-extrabold font-mono-tabular">
                    Soal #{q.number}
                  </span>
                  <span className="text-[11px] font-bold text-[#64748B] dark:text-zinc-400">
                    {q.type === 'boolean' ? 'Benar / Salah' : 'Pilihan Ganda'}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <p className="font-jp text-base sm:text-lg font-bold text-[#1E2238] dark:text-white leading-relaxed">
                    {q.question_jp}
                  </p>
                  {showFurigana && q.furigana && (
                    <p className="font-jp text-xs sm:text-sm text-indigo-600 dark:text-indigo-300 leading-relaxed">
                      {q.furigana}
                    </p>
                  )}
                </div>

                {/* Image slot in review if required */}
                {q.image.required && (
                  <div className="rounded-2xl border border-[#E5E7EB] dark:border-white/12 bg-[#F6F7F9] dark:bg-white/5 p-3">
                    {q.image.src && !brokenImages[q.id] ? (
                      <div className="relative group">
                        <img
                          src={q.image.src}
                          alt={`Ilustrasi Soal ${q.number}`}
                          onError={() => setBrokenImages((p) => ({ ...p, [q.id]: true }))}
                          className="max-h-[220px] mx-auto rounded-xl object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => setLightboxSrc(q.image.src!)}
                          className="mt-2 mx-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#1E2238] dark:text-white"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>Perbesar Gambar</span>
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-[#64748B] dark:text-zinc-400 flex items-center gap-2 py-2">
                        <ImageIcon className="w-4 h-4 shrink-0" />
                        <span>Slot Gambar PDF Soal #{q.number} ({q.image.src || 'Belum diunggah'})</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 p-3">
                    <div className="font-bold text-rose-700 dark:text-rose-300">
                      Jawaban Anda:
                    </div>
                    <div className="font-jp font-semibold text-rose-900 dark:text-rose-100 mt-0.5">
                      {userIdx !== undefined ? getManufactureOptionLabel(q.options[userIdx]) : 'Tidak dijawab'}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 p-3">
                    <div className="font-bold text-emerald-700 dark:text-emerald-300">
                      Jawaban Benar:
                    </div>
                    <div className="font-jp font-semibold text-emerald-900 dark:text-emerald-100 mt-0.5">
                      {getManufactureOptionLabel(q.options[correctIdx])}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F6F7F9] dark:bg-white/5 border border-[#E5E7EB] dark:border-white/10 p-4 space-y-2 text-xs leading-relaxed">
                  <div>
                    <span className="font-extrabold text-[#1E2238] dark:text-white inline-flex items-center gap-1">
                      <Languages className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Terjemahan:</span>
                    </span>{' '}
                    <span className="text-[#475569] dark:text-zinc-300">{q.translation_id}</span>
                  </div>
                  <div className="pt-1 border-t border-[#E5E7EB]/80 dark:border-white/10">
                    <span className="font-extrabold text-[#1E2238] dark:text-white">
                      Pembahasan:
                    </span>{' '}
                    <span className="text-[#334155] dark:text-zinc-200">{q.explanation_id}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {lightboxSrc && (
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setLightboxSrc(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full bg-white dark:bg-[#131722] rounded-3xl p-3 sm:p-4 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setLightboxSrc(null)}
                aria-label="Tutup perbesaran gambar"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={lightboxSrc}
                alt="Perbesaran gambar soal"
                className="max-h-[80vh] w-full object-contain rounded-2xl"
              />
            </div>
          </div>
        )}
      </section>
    );
  }

  // ==================== 3. KOMPONEN KUIS AKTIF ====================
  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const progressPct = questions.length > 0 ? Math.round(((currentIndex + 1) / questions.length) * 100) : 0;

  return (
    <section aria-label="Kuis Manufacture" className="space-y-4 animate-fade-up pb-24">
      {/* Sticky Top Bar */}
      <div className="sticky top-2 z-20 rounded-2xl bg-white/95 dark:bg-[#131722]/95 backdrop-blur-md border border-[#E5E7EB] dark:border-white/12 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exitActiveSession}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#E5E7EB] dark:hover:bg-white/15"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{sessionShortLabel}</span>
          </button>
          <span className="hidden sm:inline text-xs font-extrabold text-[#1E2238] dark:text-white">
            {sessionTitleText}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Toggle Furigana */}
          <button
            type="button"
            onClick={() => setShowFurigana((v) => !v)}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              showFurigana
                ? 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-400/35 text-indigo-700 dark:text-indigo-200'
                : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/12 text-[#64748B] dark:text-zinc-300'
            }`}
          >
            {showFurigana ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>ふりがな {showFurigana ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNavGrid((v) => !v)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 font-mono-tabular"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>
              {currentIndex + 1} / {questions.length}
            </span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1">
        <div className="h-2 rounded-full bg-[#E5E7EB] dark:bg-white/10 overflow-hidden">
          <div
            className="h-full bg-[#FF4F38] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] dark:text-zinc-400 font-mono-tabular">
          <span>Terjawab: {answeredCount} / {questions.length}</span>
          <span>1 Soal Benar = 1 Poin</span>
        </div>
      </div>

      {/* Collapsible Question Number Grid */}
      {showNavGrid && (
        <div className="bento-card rounded-2xl p-4 grid grid-cols-5 sm:grid-cols-10 gap-2">
          {questions.map((q, idx) => {
            const isAnswered = answers[q.id] !== undefined;
            const isCurrent = idx === currentIndex;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setCurrentIndex(idx);
                  setShowNavGrid(false);
                }}
                className={`h-9 rounded-xl text-xs font-extrabold font-mono-tabular border transition-colors ${
                  isCurrent
                    ? 'bg-[#FF4F38] border-[#FF4F38] text-white'
                    : isAnswered
                    ? 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-400/35 text-indigo-700 dark:text-indigo-200'
                    : 'bg-[#F6F7F9] dark:bg-white/5 border-[#E5E7EB] dark:border-white/12 text-[#64748B] dark:text-zinc-400'
                }`}
              >
                {q.number}
              </button>
            );
          })}
        </div>
      )}

      {/* Active Question Card */}
      {currentQuestion && (
        <div className="bento-card rounded-3xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-3 py-1 rounded-full bg-[#1E2238] dark:bg-white/15 text-white text-xs font-extrabold font-mono-tabular">
              Soal #{currentQuestion.number}
            </span>
            <span className="px-3 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#64748B] dark:text-zinc-300 text-xs font-bold">
              {currentQuestion.type === 'boolean' ? 'Benar / Salah (○ / ×)' : 'Pilihan Ganda'}
            </span>
          </div>

          {/* Japanese Question + Optional Furigana */}
          <div className="space-y-2">
            {isKotobaSetSession && (
              <p className="text-xs font-bold text-[#64748B] dark:text-zinc-400">
                Pilih arti Bahasa Indonesia yang tepat untuk kosakata berikut:
              </p>
            )}
            <h2
              className={`font-jp font-bold text-[#1E2238] dark:text-white leading-relaxed ${
                isKotobaSetSession ? 'text-2xl sm:text-3xl font-extrabold' : 'text-lg sm:text-xl'
              }`}
            >
              {currentQuestion.question_jp}
            </h2>
            {showFurigana && currentQuestion.furigana && (
              <p className="font-jp text-xs sm:text-sm font-medium text-indigo-600 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-400/20 rounded-xl px-3.5 py-2 leading-relaxed">
                {currentQuestion.furigana}
              </p>
            )}
          </div>

          {/* Image Slot when image.required === true */}
          {currentQuestion.image.required && (
            <div className="rounded-2xl border border-[#E5E7EB] dark:border-white/12 bg-[#F6F7F9] dark:bg-white/5 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 dark:text-purple-300">
                  <ImageIcon className="w-4 h-4" />
                  <span>Gambar Ilustrasi Soal #{currentQuestion.number}</span>
                </span>
                {currentQuestion.image.src && !brokenImages[currentQuestion.id] && (
                  <button
                    type="button"
                    onClick={() => setLightboxSrc(currentQuestion.image.src!)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#1E2238] dark:text-white hover:bg-[#EEF0F4]"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Zoom</span>
                  </button>
                )}
              </div>

              {currentQuestion.image.src && !brokenImages[currentQuestion.id] ? (
                <button
                  type="button"
                  onClick={() => setLightboxSrc(currentQuestion.image.src!)}
                  className="block w-full overflow-hidden rounded-xl bg-white dark:bg-[#0D1017] p-2 cursor-zoom-in"
                >
                  <img
                    src={currentQuestion.image.src}
                    alt={`Gambar Soal ${currentQuestion.number}`}
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [currentQuestion.id]: true }))
                    }
                    className="max-h-[320px] w-full object-contain mx-auto rounded-lg"
                  />
                </button>
              ) : (
                <div className="rounded-xl border border-dashed border-purple-300 dark:border-purple-400/40 bg-white/80 dark:bg-black/20 p-6 text-center space-y-1.5">
                  <ImageIcon className="w-7 h-7 mx-auto text-purple-500" />
                  <p className="text-xs font-bold text-[#1E2238] dark:text-white">
                    Slot Gambar Asli PDF (Bab {activeChapter?.bab ?? ''} — Soal #{currentQuestion.number})
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                    Path: {currentQuestion.image.src || `/images/manufacture/bab-${activeChapter?.bab ?? ''}/soal-${String(currentQuestion.number).padStart(2, '0')}.png`}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Answer Options */}
          <div className="grid grid-cols-1 gap-2.5 pt-1">
            {currentQuestion.options.map((opt, idx) => {
              const selected = answers[currentQuestion.id] === idx;
              return (
                <button
                  key={`${currentQuestion.id}-opt-${idx}`}
                  type="button"
                  onClick={() => handleSelectOption(currentQuestion.id, idx)}
                  className={`w-full text-left rounded-2xl p-3.5 sm:p-4 border transition-all flex items-center gap-3 ${
                    selected
                      ? 'bg-[#EEF2FF] dark:bg-[#6366F1]/20 border-[#6366F1] ring-1 ring-[#6366F1] text-[#1E2238] dark:text-white'
                      : 'bg-white dark:bg-[#0F131D] border-[#E5E7EB] dark:border-white/12 hover:border-[#CBD5E1] dark:hover:border-white/25 text-[#1E2238] dark:text-zinc-100'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-full border flex items-center justify-center text-xs font-extrabold font-mono-tabular shrink-0 ${
                      selected
                        ? 'bg-[#6366F1] border-[#6366F1] text-white'
                        : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/15 text-[#64748B] dark:text-zinc-300'
                    }`}
                  >
                    {getManufactureOptionKey(opt, idx, currentQuestion.type)}
                  </span>
                  <span className="font-jp text-sm sm:text-base font-semibold leading-snug">
                    {getManufactureOptionLabel(opt)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sticky Bottom Controls */}
      <div className="fixed bottom-16 sm:bottom-4 left-0 right-0 z-20 px-4 pointer-events-none">
        <div className="max-w-3xl mx-auto pointer-events-auto rounded-2xl bg-white/95 dark:bg-[#131722]/95 backdrop-blur-md border border-[#E5E7EB] dark:border-white/15 p-2.5 shadow-lg flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F6F7F9] dark:bg-white/10 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          {currentIndex < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <span>Berikutnya</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmitQuiz}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#FF4F38] hover:bg-[#e5432e] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Selesai &amp; Nilai</span>
            </button>
          )}
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxSrc && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxSrc(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-white dark:bg-[#131722] rounded-3xl p-3 sm:p-4 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxSrc(null)}
              aria-label="Tutup perbesaran gambar"
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxSrc}
              alt="Perbesaran gambar soal"
              className="max-h-[80vh] w-full object-contain rounded-2xl"
            />
          </div>
        </div>
      )}
    </section>
  );
};
