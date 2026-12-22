import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flag,
  Grid,
  Headphones,
  HelpCircle,
  Play,
  RotateCcw,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  IRODORI_A1_RENSHUU_CHAPTERS,
  formatAnswerLetters,
  resolveRenshuuAudioTrack,
  type IrodoriRenshuuChapterMeta,
  type IrodoriRenshuuQuestion,
} from '../../data/irodoriA1Renshuu';
import {
  getRenshuuQuestionsForChapter,
} from '../../data/irodoriA1RenshuuBank';
import { api } from '../../lib/api';
import { IrodoriMiniAudioPlayer } from './IrodoriMiniAudioPlayer';

export const RENSHUU_CBT_SCORES_KEY = 'to_uchiha_irodori_a1_renshuu_scores_v1';
const KKM_PERCENT = 80;

function getClearQuestionInstruction(q: IrodoriRenshuuQuestion): string {
  const prompt = q.promptJp.trim();
  if (q.sectionNum === 1) {
    // Check if prompt is romaji in quotes like 「a」, 「kaaten」
    if (/^「[a-zA-Z0-9\s\-']+」$/.test(prompt)) {
      return 'Pilihlah huruf Hiragana atau Katakana yang sesuai dengan bunyi romaji di bawah ini.';
    }
    // Check if prompt has Kanji and options are hiragana
    const hasJapaneseOpts = q.options.some((o) => /[\u3040-\u309f\u30a0-\u30ff]/.test(o));
    const hasKanjiInPrompt = /[\u4e00-\u9faf]/.test(prompt);
    const isQuotedIndo = /^「[a-zA-Z0-9\s;,().\-/（）]+」$/.test(prompt);
    if (isQuotedIndo) {
      return 'Pilihlah kosakata atau penulisan Bahasa Jepang yang tepat untuk arti berikut.';
    }
    if (hasKanjiInPrompt && hasJapaneseOpts) {
      return 'Pilihlah cara baca (Hiragana) yang tepat untuk kata/Kanji yang ditanyakan pada soal berikut.';
    }
    return 'Pilihlah kosakata, huruf, atau cara baca yang paling tepat.';
  }
  if (q.sectionNum === 2) {
    if (prompt.includes('（ ）') || prompt.includes('( )') || prompt.includes('（　）')) {
      return 'Pilihlah partikel, kata kerja, atau ungkapan yang paling tepat untuk mengisi bagian kosong (　).';
    }
    return 'Pilihlah ungkapan atau respon percakapan yang paling tepat sesuai situasi berikut.';
  }
  if (q.sectionNum === 3) {
    return 'Perhatikan pertanyaan berikut (dan putar audio jika tersedia), lalu pilihlah jawaban yang paling tepat.';
  }
  return 'Bacalah pertanyaan pemahaman berikut dengan cermat, lalu pilihlah jawaban yang sesuai.';
}

interface ChapterCbtScoreRecord {
  bestScore: number;
  totalQuestions: number;
  lastPercent: number;
  attempts: number;
  updatedAt: string;
}

function loadChapterScores(): Record<number, ChapterCbtScoreRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(RENSHUU_CBT_SCORES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveChapterScore(chapter: number, correctCount: number, totalQuestions: number) {
  const prev = loadChapterScores();
  const existing = prev[chapter];
  const percent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const next: Record<number, ChapterCbtScoreRecord> = {
    ...prev,
    [chapter]: {
      bestScore: existing ? Math.max(existing.bestScore, correctCount) : correctCount,
      totalQuestions,
      lastPercent: percent,
      attempts: (existing?.attempts ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RENSHUU_CBT_SCORES_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface IrodoriRenshuuCbtViewProps {
  onBack: () => void;
  onChapterCompleted?: (chapter: number) => void;
}

export const IrodoriRenshuuCbtView: React.FC<IrodoriRenshuuCbtViewProps> = ({
  onBack,
  onChapterCompleted,
}) => {
  const [scores, setScores] = useState<Record<number, ChapterCbtScoreRecord>>(() =>
    loadChapterScores(),
  );
  const [activeChapterMeta, setActiveChapterMeta] = useState<IrodoriRenshuuChapterMeta | null>(
    null,
  );
  const [questions, setQuestions] = useState<IrodoriRenshuuQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [showNavGrid, setShowNavGrid] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // CBT elapsed timer while active & not submitted
  useEffect(() => {
    if (!activeChapterMeta || submitted) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeChapterMeta, submitted]);

  const startChapterCbt = (meta: IrodoriRenshuuChapterMeta) => {
    const qs = getRenshuuQuestionsForChapter(meta.chapter);
    setActiveChapterMeta(meta);
    setQuestions(qs);
    setCurrentIdx(0);
    setAnswers({});
    setFlaggedIds(new Set());
    setShowNavGrid(false);
    setSubmitted(false);
    setElapsedSeconds(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectOption = (qId: string, optIndex: number) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qId]: optIndex }));
  };

  const handleToggleFlag = (qId: string) => {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  const handleGoQuestion = (nextIdx: number) => {
    const clamped = Math.min(Math.max(0, nextIdx), Math.max(0, questions.length - 1));
    setCurrentIdx(clamped);
    setShowNavGrid(false);
  };

  const evaluation = useMemo(() => {
    let correct = 0;
    const perQuestion = questions.map((q) => {
      const picked = answers[q.id];
      const isCorrect = typeof picked === 'number' && q.correctIndices.includes(picked);
      if (isCorrect) correct += 1;
      return { q, picked, isCorrect };
    });
    const total = questions.length;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { correct, total, percent, perQuestion };
  }, [questions, answers]);

  const handleSubmitCbt = () => {
    if (!activeChapterMeta) return;
    setSubmitted(true);
    const updated = saveChapterScore(
      activeChapterMeta.chapter,
      evaluation.correct,
      evaluation.total,
    );
    setScores(updated);
    const exactPct =
      evaluation.total > 0 ? (evaluation.correct / evaluation.total) * 100 : 0;
    if (exactPct >= KKM_PERCENT) {
      onChapterCompleted?.(activeChapterMeta.chapter);
    }
    void api
      .submitIrodoriScore({
        category: 'renshuu-a1',
        unitId: `irodori-a1-bab-${activeChapterMeta.chapter}`,
        title: `いろどり A1 · ${activeChapterMeta.labelJp} (${activeChapterMeta.titleId})`,
        score: evaluation.correct,
        maxScore: evaluation.total,
        durationSeconds: elapsedSeconds,
        submittedAt: new Date().toISOString(),
      })
      .catch(() => {
        // ignore transient network error
      });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 1. Chapter Selector Grid (教室のことば + 第1課–第18課)
  if (!activeChapterMeta) {
    const completedChapters = Object.values(scores).filter(
      (s) => s.totalQuestions > 0 && Math.round((s.bestScore / s.totalQuestions) * 100) >= KKM_PERCENT,
    ).length;

    return (
      <section className="space-y-4 animate-fade-up">
        <div className="bento-card rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Menu A1</span>
            </button>
            <span className="px-3 py-1 rounded-full bg-[#FFF7ED] dark:bg-amber-500/20 border border-[#FED7AA] dark:border-amber-400/30 text-[#B45309] dark:text-amber-200 text-xs font-bold font-jp">
              練習 (れんしゅう) · Mode CBT
            </span>
          </div>

          <span className="text-xs font-mono-tabular font-bold text-[#1E2238] dark:text-white">
            {completedChapters}/19 Bab Lulus (KKM {KKM_PERCENT}%)
          </span>
        </div>

        <div className="bento-card rounded-3xl p-4 sm:p-5 space-y-2">
          <h2 className="font-jp text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
            Latihan Soal Per Bab — いろどり 入門 (A1)
          </h2>
          <p className="text-xs text-[#64748B] dark:text-zinc-400">
            Seluruh paket latihan resmi (<strong>教室のことば</strong> &amp;{' '}
            <strong>第1課–第18課</strong>) sudah disinkronkan 100% dengan kunci jawaban resmi{' '}
            <em>入門 解答</em> dan disajikan dalam antarmuka simulasi CBT.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {IRODORI_A1_RENSHUU_CHAPTERS.map((meta) => {
            const chapterQs = getRenshuuQuestionsForChapter(meta.chapter);
            const rec = scores[meta.chapter];
            const bestPct =
              rec && rec.totalQuestions > 0
                ? Math.round((rec.bestScore / rec.totalQuestions) * 100)
                : null;
            const passed = bestPct !== null && bestPct >= KKM_PERCENT;
            const kkmTarget = Math.ceil(chapterQs.length * (KKM_PERCENT / 100));

            return (
              <div
                key={meta.chapter}
                className="bento-card rounded-2xl p-4 flex flex-col justify-between gap-3.5 hover:border-[#6366F1] transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#1E2238] dark:bg-[#6366F1] text-white text-xs font-extrabold font-jp">
                      {meta.labelJp}
                    </span>
                    <span className="text-[11px] font-mono-tabular font-semibold text-[#64748B] dark:text-zinc-400">
                      {chapterQs.length} Soal
                    </span>
                  </div>
                  <h3 className="font-jp text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white leading-snug">
                    {meta.titleJp}
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400">{meta.titleId}</p>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[#E5E7EB] dark:border-white/10">
                  {rec ? (
                    <div className="flex items-center justify-between text-xs font-mono-tabular">
                      <span className="text-[#64748B] dark:text-zinc-400">
                        Skor Terbaik ({rec.attempts}x)
                      </span>
                      <span
                        className={`font-extrabold ${
                          passed ? 'text-[#059669] dark:text-emerald-300' : 'text-[#D97706]'
                        }`}
                      >
                        {rec.bestScore}/{rec.totalQuestions} ({bestPct}%)
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#94A3B8] font-medium flex items-center justify-between">
                      <span>Belum pernah dikerjakan</span>
                      <span className="font-mono-tabular text-[#64748B] dark:text-zinc-400">
                        KKM {kkmTarget}/{chapterQs.length} (80%)
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={chapterQs.length === 0}
                    onClick={() => startChapterCbt(meta)}
                    className="w-full min-h-[40px] px-4 py-2 rounded-xl bento-cta text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{rec ? 'Ulangi CBT Bab Ini' : 'Mulai Latihan CBT'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // 2. CBT Result & Evaluation View
  if (submitted) {
    const passed = evaluation.percent >= KKM_PERCENT;
    const kkmTarget = Math.ceil(evaluation.total * (KKM_PERCENT / 100));
    return (
      <section className="space-y-5 animate-fade-up">
        <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveChapterMeta(null)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Daftar Bab 練習</span>
            </button>

            <span className="px-3 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 text-xs font-mono-tabular font-bold text-[#64748B] dark:text-zinc-300">
              Waktu: {formatClock(elapsedSeconds)}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2">
                <Award className={`w-5 h-5 ${passed ? 'text-[#10B981]' : 'text-[#F59E0B]'}`} />
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
                  Hasil CBT · {activeChapterMeta.labelJp} ({activeChapterMeta.titleJp})
                </span>
              </div>
              <div className="text-3xl font-extrabold font-mono-tabular text-[#1E2238] dark:text-white flex flex-wrap items-center gap-2.5">
                <span>
                  {evaluation.correct} / {evaluation.total}{' '}
                  <span className="text-lg text-[#6366F1]">({evaluation.percent}%)</span>
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                    passed
                      ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#059669] dark:text-emerald-300 border border-[#10B981]/40'
                      : 'bg-[#FEF2F2] dark:bg-red-500/20 text-[#DC2626] dark:text-red-300 border border-[#EF4444]/40'
                  }`}
                >
                  {passed ? `LULUS · KKM ${KKM_PERCENT}%` : `BELUM LULUS · KKM ${KKM_PERCENT}%`}
                </span>
              </div>
              <p className="text-xs text-[#64748B] dark:text-zinc-400">
                {passed
                  ? `Bagus! Anda lulus latihan bab ini (minimal ${kkmTarget}/${evaluation.total} soal benar) dan progres tersimpan.`
                  : `Nilai minimal kelulusan (KKM 80%) adalah ${kkmTarget}/${evaluation.total} soal benar. Periksa kunci jawaban resmi di bawah lalu coba ulang.`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => startChapterCbt(activeChapterMeta)}
              className="min-h-[44px] px-5 py-2.5 rounded-2xl bento-cta text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Kerjakan Ulang</span>
            </button>
          </div>
        </div>

        {/* Pembahasan & Kunci Jawaban Resmi */}
        <div className="space-y-3">
          {evaluation.perQuestion.map(({ q, picked, isCorrect }, idx) => {
            const expectedStr = formatAnswerLetters(q.correctIndices);
            const pickedStr =
              typeof picked === 'number' ? formatAnswerLetters([picked]) : 'Tidak dijawab';
            return (
              <div
                key={q.id}
                className={`bento-card rounded-2xl p-4 space-y-2.5 border ${
                  isCorrect
                    ? 'border-[#10B981]/45'
                    : 'border-[#EF4444]/45'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded-md bg-[#F6F7F9] dark:bg-white/10 font-mono-tabular font-bold text-[#1E2238] dark:text-white">
                      No. {idx + 1} · Bag. {q.sectionNum} {q.subLabel}
                    </span>
                    {q.audioCode && (
                      <span className="px-2 py-0.5 rounded-md bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#4F46E5] dark:text-indigo-200 font-mono-tabular font-bold">
                        【{q.audioCode}】
                      </span>
                    )}
                  </div>

                  {isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#059669] dark:text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Benar ({pickedStr})</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626] dark:text-red-300">
                      <XCircle className="w-4 h-4" />
                      <span>
                        Jawaban: {pickedStr} · Kunci Resmi: {expectedStr}
                      </span>
                    </span>
                  )}
                </div>

                <div className="font-jp text-sm font-bold text-[#1E2238] dark:text-white whitespace-pre-line">
                  {q.promptJp}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  {q.options.map((opt, optIdx) => {
                    const isRightOpt = q.correctIndices.includes(optIdx);
                    const isUserOpt = picked === optIdx;
                    return (
                      <div
                        key={optIdx}
                        className={`px-3 py-2 rounded-xl border font-jp ${
                          isRightOpt
                            ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 border-[#10B981] text-[#065F46] dark:text-emerald-200 font-bold'
                            : isUserOpt
                              ? 'bg-[#FEF2F2] dark:bg-red-500/20 border-[#EF4444] text-[#991B1B] dark:text-red-200'
                              : 'bg-[#F6F7F9] dark:bg-white/[0.03] border-[#E5E7EB] dark:border-white/10 text-[#64748B] dark:text-zinc-400'
                        }`}
                      >
                        {String.fromCharCode(97 + optIdx)}. {opt}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // 3. Active Distraction-Free CBT Question Runner
  const q = questions[currentIdx];
  if (!q) return null;

  const answeredCount = Object.keys(answers).length;
  const isFlagged = flaggedIds.has(q.id);
  const resolvedAudioTrack = resolveRenshuuAudioTrack(q.audioCode);

  return (
    <section className="space-y-4 pb-20 animate-fade-up">
      {/* Sticky Top CBT Bar */}
      <div className="sticky top-[76px] z-20 bento-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setActiveChapterMeta(null)}
            className="min-h-[36px] px-3 py-1 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
          <div className="min-w-0">
            <div className="font-jp text-xs sm:text-sm font-extrabold text-[#1E2238] dark:text-white truncate">
              {activeChapterMeta.labelJp} · {activeChapterMeta.titleJp}
            </div>
            <div className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
              Terjawab {answeredCount}/{questions.length}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-lg bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-mono-tabular font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#FF4F38]" />
            <span>{formatClock(elapsedSeconds)}</span>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#EEF2FF] dark:bg-[#6366F1]/25 text-[#4F46E5] dark:text-indigo-200 text-xs font-mono-tabular font-extrabold">
            Soal {currentIdx + 1} / {questions.length}
          </span>
          <button
            type="button"
            onClick={() => handleToggleFlag(q.id)}
            aria-label="Tandai soal"
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
              isFlagged
                ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                : 'bg-white dark:bg-[#131722] border-[#E5E7EB] dark:border-white/12 text-[#64748B]'
            }`}
          >
            <Flag className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Collapsible Question Grid */}
      {showNavGrid && (
        <div className="bento-card rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-extrabold text-[#1E2238] dark:text-white">
            Lompat ke Nomor Soal
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
            {questions.map((item, idx) => {
              const isCur = idx === currentIdx;
              const isAns = typeof answers[item.id] === 'number';
              const isFlg = flaggedIds.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleGoQuestion(idx)}
                  className={`min-h-[36px] rounded-xl border text-xs font-mono-tabular font-bold transition-colors ${
                    isCur
                      ? 'bg-[#6366F1] border-[#6366F1] text-white'
                      : isFlg
                        ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                        : isAns
                          ? 'bg-[#ECFDF5] border-[#10B981] text-[#059669]'
                          : 'bg-[#F6F7F9] dark:bg-white/5 border-[#E5E7EB] dark:border-white/10 text-[#64748B] dark:text-zinc-300'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Question Card */}
      <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB] dark:border-white/10">
          <div className="space-y-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6366F1] dark:text-indigo-300">
              Bagian {q.sectionNum} · {q.subLabel}
            </span>
            <h3 className="font-jp text-xs sm:text-sm font-bold text-[#64748B] dark:text-zinc-300">
              {q.sectionTitle}
            </h3>
          </div>

          <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[11px] font-mono-tabular font-bold text-[#64748B] dark:text-zinc-300">
            KKM 80%
          </span>
        </div>

        {/* Clear Explanation of What Is Being Asked */}
        <div className="rounded-2xl bg-[#EEF2FF]/70 dark:bg-[#6366F1]/15 border border-[#C7D2FE] dark:border-[#6366F1]/30 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#3730A3] dark:text-indigo-200">
          <HelpCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#4F46E5] dark:text-indigo-300" />
          <div>
            <span className="font-extrabold">Yang Ditanyakan: </span>
            <span className="font-medium">{getClearQuestionInstruction(q)}</span>
          </div>
        </div>

        {/* Audio Player if question has audioCode */}
        {q.audioCode && (
          resolvedAudioTrack ? (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#4F46E5] dark:text-indigo-300 flex items-center gap-1.5">
                <Headphones className="w-3.5 h-3.5" />
                <span>Audio Chōkai Asli · 【{q.audioCode}】</span>
              </div>
              <IrodoriMiniAudioPlayer track={resolvedAudioTrack} compact />
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-mono-tabular font-bold text-[#1E2238] dark:text-white">
                <VolumeX className="w-4 h-4 text-[#94A3B8]" />
                <span>Referensi Audio: 【{q.audioCode}】</span>
              </span>
              <span className="text-[11px] text-[#64748B] dark:text-zinc-400">
                File audio bab ini belum diunggah (tanpa TTS)
              </span>
            </div>
          )
        )}

        {/* Prompt Text */}
        <div className="font-jp text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white leading-relaxed whitespace-pre-line">
          {q.promptJp}
        </div>

        {/* Multiple-Choice Options A-D */}
        <div className="space-y-2.5">
          {q.options.map((opt, optIdx) => {
            const isSelected = answers[q.id] === optIdx;
            const letter = String.fromCharCode(65 + optIdx);
            return (
              <button
                key={optIdx}
                type="button"
                onClick={() => handleSelectOption(q.id, optIdx)}
                className={`w-full min-h-[52px] p-3.5 sm:px-4 rounded-2xl border text-left flex items-center gap-3.5 transition-all ${
                  isSelected
                    ? 'bg-[#EEF2FF] dark:bg-[#6366F1]/25 border-[#6366F1] ring-2 ring-[#6366F1]/20'
                    : 'bg-[#F6F7F9] dark:bg-white/[0.04] border-[#E5E7EB] dark:border-white/12 hover:border-[#6366F1]/60'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-full font-mono-tabular font-extrabold text-xs flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-[#6366F1] text-white'
                      : 'bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/15 text-[#1E2238] dark:text-zinc-200'
                  }`}
                >
                  {letter}
                </span>
                <span className="font-jp text-sm sm:text-base font-semibold text-[#1E2238] dark:text-white">
                  {opt}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Sticky CBT Action Bar */}
      <div className="bento-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentIdx <= 0}
            onClick={() => handleGoQuestion(currentIdx - 1)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNavGrid((v) => !v)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5"
          >
            <Grid className="w-4 h-4" />
            <span>Nomor</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {currentIdx < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => handleGoQuestion(currentIdx + 1)}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <span>Berikutnya</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmitCbt}
              className="min-h-[42px] px-5 py-2 rounded-xl bento-cta text-xs font-bold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Kumpulkan &amp; Nilai</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
