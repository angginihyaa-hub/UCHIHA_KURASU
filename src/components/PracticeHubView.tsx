import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  RefreshCw,
  RotateCcw,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { SECTION_LABELS, type PracticeQuestionItem } from '../types/jft';
import { useAppTheme } from '../utils/theme';
import { AudioPlayer } from './AudioPlayer';
import { HighlightedJapaneseText } from './HighlightedJapaneseText';

interface PracticeHubViewProps {
  maxUnlockedStep: number;
  initialMode?: 'wrong' | 'flashcards';
  initialStepFilter?: number;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;

export const PracticeHubView: React.FC<PracticeHubViewProps> = ({
  maxUnlockedStep,
  initialMode = 'wrong',
  initialStepFilter,
}) => {
  const [mode, setMode] = useState<'wrong' | 'flashcards'>(initialMode);
  const [stepFilter, setStepFilter] = useState<number | 'all'>(initialStepFilter || 'all');
  const [items, setItems] = useState<PracticeQuestionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [index, setIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [audioPlays, setAudioPlays] = useState<Record<string, number>>({});

  // Flashcard specific state
  const [flashSubMode, setFlashSubMode] = useState<'flip' | 'quiz'>('flip');
  const [flipped, setFlipped] = useState(false);
  const { isDark } = useAppTheme();
  const [knownIds, setKnownIds] = useState<Record<string, boolean>>({});
  const [sprintSecondsLeft, setSprintSecondsLeft] = useState(300);

  const loadItems = useCallback(
    async (targetMode: 'wrong' | 'flashcards', targetStep: number | 'all') => {
      setLoading(true);
      setError(null);
      setIndex(0);
      setSelectedAnswers({});
      setFlipped(false);
      setKnownIds({});
      setSprintSecondsLeft(300);
      try {
        const stepParam = targetStep === 'all' ? undefined : targetStep;
        if (targetMode === 'wrong') {
          const res = await api.getWrongPractice(stepParam);
          setItems(res.items);
        } else {
          const res = await api.getFlashcards(stepParam);
          setItems(res.items);
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Gagal memuat latihan ringan.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadItems(mode, stepFilter);
  }, [mode, stepFilter, loadItems]);

  // 5-minute sprint timer in Flashcard Quiz mode
  useEffect(() => {
    if (mode !== 'flashcards' || flashSubMode !== 'quiz' || items.length === 0) return;
    const timer = window.setInterval(() => {
      setSprintSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, flashSubMode, items.length]);

  const currentItem = items[index] || null;
  const currentSelected = currentItem ? selectedAnswers[currentItem.id] : undefined;
  const hasAnsweredCurrent = typeof currentSelected === 'number';

  const correctCount = items.filter((it) => selectedAnswers[it.id] === it.correctIndex).length;
  const answeredCount = Object.keys(selectedAnswers).length;
  const knownCount = Object.values(knownIds).filter(Boolean).length;

  const formatMmSs = (sec: number) =>
    `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <section className="space-y-5">
      {/* Mode Switcher Header */}
      <div className="bento-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">Mode Belajar Ringan (Tanpa Beban Timer TO)</h2>
            <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-1">
              Cocok untuk latihan santai dari HP 5–10 menit untuk menaikkan nilai sebelum mengulang TO penuh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={stepFilter === 'all' ? 'all' : String(stepFilter)}
              onChange={(e) =>
                setStepFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              aria-label="Filter Step latihan"
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B0D13] border border-[#E5E5E2] dark:border-white/15 text-xs text-[#1E2238] dark:text-zinc-200"
            >
              <option value="all">Semua Step Terbuka (1–{maxUnlockedStep})</option>
              {Array.from({ length: maxUnlockedStep }, (_, i) => i + 1).map((sn) => (
                <option key={sn} value={sn}>
                  Khusus Step {sn}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void loadItems(mode, stepFilter)}
              disabled={loading}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/15 hover:bg-[#FAFAF9] dark:hover:bg-white/15 text-xs font-semibold text-[#1E2238] dark:text-zinc-200 inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setMode('wrong')}
            className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
              mode === 'wrong'
                ? 'bg-[#FFF1F2] dark:bg-red-500/15 border-[#FF4F38]/60 text-[#1E2238] dark:text-white'
                : 'bg-[#FAFAF9] dark:bg-white/[0.04] border-[#E5E5E2] dark:border-white/10 text-[#64748B] dark:text-zinc-300 hover:bg-white dark:hover:bg-white/[0.08]'
            }`}
          >
            <RotateCcw className="w-5 h-5 text-[#FF4F38] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-[#1E2238] dark:text-white">Latihan Soal yang Pernah Salah</div>
              <div className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                Fokus mengulang soal yang masih keliru di riwayat TO Anda beserta pembahasannya.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('flashcards')}
            className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
              mode === 'flashcards'
                ? 'bg-[#EEF2FF] dark:bg-[#6366F1]/20 border-[#6366F1] text-[#1E2238] dark:text-white'
                : 'bg-[#FAFAF9] dark:bg-white/[0.04] border-[#E5E5E2] dark:border-white/10 text-[#64748B] dark:text-zinc-300 hover:bg-white dark:hover:bg-white/[0.08]'
            }`}
          >
            <Zap className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-[#1E2238] dark:text-white">Flashcard &amp; Kuis Kilat 5 Menit</div>
              <div className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                12 kartu kosakata, kanji, dan ekspresi acak untuk pemanasan cepat dari HP.
              </div>
            </div>
          </button>
        </div>

        {mode === 'flashcards' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E5E2] dark:border-white/10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFlashSubMode('flip');
                  setFlipped(false);
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                  flashSubMode === 'flip'
                    ? 'bg-[#1E2238] dark:bg-[#6366F1] text-white'
                    : 'bg-[#FAFAF9] dark:bg-white/[0.04] border border-[#E5E5E2] dark:border-white/10 text-[#64748B] dark:text-zinc-300'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Kartu Balik (Flashcard)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlashSubMode('quiz');
                  setSprintSecondsLeft(300);
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                  flashSubMode === 'quiz'
                    ? 'bg-[#1E2238] dark:bg-[#6366F1] text-white'
                    : 'bg-[#FAFAF9] dark:bg-white/[0.04] border border-[#E5E5E2] dark:border-white/10 text-[#64748B] dark:text-zinc-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Kuis Kilat 5 Menit</span>
              </button>
            </div>

            {flashSubMode === 'quiz' ? (
              <span className="text-xs font-mono-tabular text-[#B45309] dark:text-amber-300 font-bold">
                Sisa Sprint: {formatMmSs(sprintSecondsLeft)} · Skor: {correctCount}/{items.length}
              </span>
            ) : (
              <span className="text-xs font-mono-tabular text-[#059669] dark:text-emerald-300 font-semibold">
                Sudah Hafal: {knownCount} / {items.length} kartu
              </span>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] dark:bg-red-950/60 border border-[#FECACA] dark:border-red-500/40 text-sm text-[#991B1B] dark:text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bento-card p-10 text-center text-sm text-[#64748B] dark:text-zinc-400">
          Memuat soal latihan ringan...
        </div>
      ) : items.length === 0 ? (
        <div className="bento-card p-8 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-[#10B981] mx-auto" />
          <p className="text-base font-bold text-[#1E2238] dark:text-white">
            {mode === 'wrong'
              ? 'Belum ada soal salah pada filter ini!'
              : 'Belum ada kartu kosakata tersedia untuk Step ini.'}
          </p>
          <p className="text-xs text-[#64748B] dark:text-zinc-400 max-w-md mx-auto">
            {mode === 'wrong'
              ? 'Anda belum mengerjakan simulasi atau seluruh soal yang pernah salah sudah dijawab benar pada percobaan terbaru. Coba mode Flashcard & Kuis Kilat 5 Menit!'
              : 'Pilih filter Semua Step Terbuka untuk berlatih acak.'}
          </p>
        </div>
      ) : mode === 'flashcards' && flashSubMode === 'flip' && currentItem ? (
        /* Interactive Flip Flashcard UI */
        <div className="bento-card p-5 sm:p-7 space-y-5">
          <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-zinc-400">
            <span className="font-semibold text-[#1E2238] dark:text-zinc-200">
              Kartu {index + 1} / {items.length} · Step {currentItem.stepNumber} (
              {SECTION_LABELS[currentItem.section]?.short})
            </span>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="text-[#6366F1] dark:text-amber-300 font-semibold"
            >
              {flipped ? 'Tutup Jawaban' : 'Ketuk Kartu untuk Balik'}
            </button>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => setFlipped((f) => !f)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFlipped((f) => !f);
              }
            }}
            className={`cursor-pointer rounded-2xl border p-6 sm:p-8 min-h-[240px] flex flex-col justify-center transition-colors ${
              flipped
                ? 'bg-[#ECFDF5] dark:bg-[#17221E] border-[#10B981]/50'
                : 'bg-[#FAFAF9] dark:bg-[#1A1F2E] text-[#1E2238] dark:text-white border-[#E5E5E2] dark:border-white/12 hover:border-[#6366F1]'
            }`}
          >
            {!flipped ? (
              <div className="space-y-4">
                {currentItem.imageUrl && (
                  <img
                    src={currentItem.imageUrl}
                    alt="Ilustrasi flashcard"
                    className="max-h-48 mx-auto rounded-lg object-contain"
                  />
                )}
                <p className="font-jp text-xl sm:text-2xl font-semibold text-center whitespace-pre-line leading-relaxed text-[#1E2238] dark:text-white">
                  <HighlightedJapaneseText
                    text={currentItem.promptJp}
                    highlightTargets={currentItem.highlightTargets}
                    darkSurface={isDark}
                  />
                </p>
                <p className="text-xs text-center text-[#64748B] dark:text-zinc-400 pt-2">
                  Coba tebak artinya/jawabannya dulu, lalu ketuk kartu ini untuk membalik.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-center">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5] dark:bg-emerald-500/20 text-[#059669] dark:text-emerald-300 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Jawaban Tepat ({OPTION_KEYS[currentItem.correctIndex]})
                </div>
                <div className="font-jp text-2xl sm:text-3xl font-bold text-[#1E2238] dark:text-white">
                  {currentItem.options[currentItem.correctIndex]}
                </div>
                <p className="text-sm text-[#334155] dark:text-zinc-200 max-w-xl mx-auto leading-relaxed">
                  {currentItem.explanation}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => {
                setIndex((i) => Math.max(0, i - 1));
                setFlipped(false);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/15 text-xs font-semibold text-[#1E2238] dark:text-zinc-200 disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Sebelumnya</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setKnownIds((prev) => ({ ...prev, [currentItem.id]: true }));
                  if (index + 1 < items.length) {
                    setIndex(index + 1);
                    setFlipped(false);
                  }
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Sudah Hafal</span>
              </button>
              <button
                type="button"
                disabled={index + 1 >= items.length}
                onClick={() => {
                  setIndex((i) => Math.min(items.length - 1, i + 1));
                  setFlipped(false);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bento-cta text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <span>Berikutnya</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : currentItem ? (
        /* Interactive Drill / Quick Quiz UI (used for Wrong Question Practice & Flashcard Sprint Quiz) */
        <div className="bento-card overflow-hidden">
          <div className="px-5 py-3.5 bg-[#FAFAF9] dark:bg-[#1A1F2E] border-b border-[#E5E5E2] dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#6366F1] dark:text-indigo-300 font-mono-tabular">
              Soal {index + 1} / {items.length} · Step {currentItem.stepNumber} (
              {SECTION_LABELS[currentItem.section]?.jp})
            </span>
            <span className="font-semibold text-[#64748B] dark:text-zinc-300 font-mono-tabular">
              Benar: {correctCount} / {answeredCount} terjawab
            </span>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            {currentItem.audioUrl && (
              <AudioPlayer
                audioUrl={currentItem.audioUrl}
                audioScriptJp={currentItem.audioScriptJp}
                playCount={audioPlays[currentItem.id] || 0}
                onPlayIncrement={() =>
                  setAudioPlays((prev) => ({
                    ...prev,
                    [currentItem.id]: (prev[currentItem.id] || 0) + 1,
                  }))
                }
              />
            )}

            {currentItem.imageUrl && (
              <img
                src={currentItem.imageUrl}
                alt={`Gambar soal ${index + 1}`}
                className="w-full max-h-[340px] object-contain rounded-xl border border-[#E5E5E2] dark:border-white/12 bg-[#FAFAF9] dark:bg-[#0B0D13]"
              />
            )}

            <p className="font-jp text-lg sm:text-xl font-medium text-[#1E2238] dark:text-white whitespace-pre-line leading-relaxed">
              <HighlightedJapaneseText
                text={currentItem.promptJp}
                highlightTargets={currentItem.highlightTargets}
                darkSurface={isDark}
              />
            </p>

            {mode === 'wrong' &&
              typeof currentItem.lastSelectedIndex === 'number' &&
              !hasAnsweredCurrent && (
                <p className="text-xs text-[#B45309] dark:text-amber-200 bg-[#FFFBEB] dark:bg-amber-500/15 border border-[#FCD34D] dark:border-amber-400/35 rounded-xl px-3 py-2">
                  Catatan: Sebelumnya Anda memilih opsi{' '}
                  <strong>{OPTION_KEYS[currentItem.lastSelectedIndex]}</strong>. Coba pilih jawaban yang paling tepat sekarang.
                </p>
              )}

            <div className="space-y-2.5">
              {currentItem.options.map((opt, optIdx) => {
                const key = OPTION_KEYS[optIdx] || String(optIdx + 1);
                const optImg = currentItem.optionImages?.[optIdx];
                const isSelected = currentSelected === optIdx;
                const isRightOption = currentItem.correctIndex === optIdx;

                let cardStyle =
                  'border-[#E5E5E2] dark:border-white/12 bg-white dark:bg-[#1A1F2E] hover:bg-[#FAFAF9] dark:hover:bg-white/[0.08] text-[#1E2238] dark:text-zinc-100';
                if (hasAnsweredCurrent) {
                  if (isRightOption) {
                    cardStyle =
                      'border-[#10B981] bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#065F46] dark:text-emerald-200';
                  } else if (isSelected) {
                    cardStyle =
                      'border-[#FF4F38] bg-[#FEF2F2] dark:bg-red-500/15 text-[#991B1B] dark:text-red-200';
                  } else {
                    cardStyle =
                      'border-[#E5E5E2] dark:border-white/10 bg-[#FAFAF9] dark:bg-white/[0.03] opacity-65 text-[#64748B] dark:text-zinc-400';
                  }
                }

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={hasAnsweredCurrent}
                    onClick={() =>
                      setSelectedAnswers((prev) => ({ ...prev, [currentItem.id]: optIdx }))
                    }
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-colors ${cardStyle}`}
                  >
                    <span className="w-8 h-8 rounded-full bg-[#F5F5F4] dark:bg-white/10 border border-[#E5E5E2] dark:border-white/15 font-bold text-xs font-mono-tabular flex items-center justify-center shrink-0">
                      {key}
                    </span>
                    <div className="flex-1 space-y-1">
                      {optImg && (
                        <img
                          src={optImg}
                          alt={`Opsi ${key}`}
                          className="max-h-28 rounded-lg object-contain border border-[#E5E5E2] dark:border-white/10 bg-white"
                        />
                      )}
                      {opt && <div className="font-jp text-sm sm:text-base">{opt}</div>}
                    </div>
                    {hasAnsweredCurrent && isRightOption && (
                      <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                    )}
                    {hasAnsweredCurrent && isSelected && !isRightOption && (
                      <XCircle className="w-5 h-5 text-[#FF4F38] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {hasAnsweredCurrent && (
              <div
                className={`p-4 rounded-2xl border text-sm space-y-1.5 ${
                  currentSelected === currentItem.correctIndex
                    ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#A7F3D0] dark:border-emerald-500/35 text-[#065F46] dark:text-emerald-200'
                    : 'bg-[#FFFBEB] dark:bg-amber-500/15 border-[#FCD34D] dark:border-amber-400/35 text-[#92400E] dark:text-amber-200'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  <span>Pembahasan:</span>
                </div>
                <p className="leading-relaxed">{currentItem.explanation}</p>
              </div>
            )}

            <div className="pt-3 border-t border-[#E5E5E2] dark:border-white/10 flex items-center justify-between">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/15 text-xs font-semibold text-[#1E2238] dark:text-zinc-200 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>

              <button
                type="button"
                disabled={index + 1 >= items.length}
                onClick={() => setIndex((i) => Math.min(items.length - 1, i + 1))}
                className="min-h-[44px] px-5 py-2 rounded-xl bento-cta text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <span>Soal Berikutnya</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
};
