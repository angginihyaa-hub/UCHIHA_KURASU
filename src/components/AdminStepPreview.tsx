import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  X,
  ZoomIn,
} from 'lucide-react';
import { SECTION_LABELS, type ExamStep, type Question } from '../types/jft';
import { AudioPlayer } from './AudioPlayer';
import { HighlightedJapaneseText } from './HighlightedJapaneseText';

interface AdminStepPreviewProps {
  steps: ExamStep[];
  questions: Question[];
  initialStepNumber: number;
  onChangeStep: (stepNumber: number) => void;
  onEditQuestion: (question: Question) => void;
  onClose: () => void;
}

export const AdminStepPreview: React.FC<AdminStepPreviewProps> = ({
  steps = [],
  questions = [],
  initialStepNumber,
  onChangeStep,
  onEditQuestion,
  onClose,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showKeyAndExplanation, setShowKeyAndExplanation] = useState(true);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [selectedTestAnswer, setSelectedTestAnswer] = useState<Record<string, number>>({});

  const safeSteps = Array.isArray(steps) ? steps : [];
  const safeQuestions = Array.isArray(questions) ? questions : [];

  const stepMeta = useMemo(
    () => safeSteps.find((s) => s.stepNumber === initialStepNumber),
    [safeSteps, initialStepNumber],
  );
  const stepQuestions = useMemo(
    () => safeQuestions.filter((q) => q.stepNumber === initialStepNumber),
    [safeQuestions, initialStepNumber],
  );

  const safeIndex = Math.min(currentIndex, Math.max(0, stepQuestions.length - 1));
  const currentQuestion = stepQuestions[safeIndex];

  const handleStepSelect = (nextStep: number) => {
    setCurrentIndex(0);
    onChangeStep(nextStep);
  };

  return (
    <div className="min-h-dvh bg-[#141519] text-[#F3F4F6] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#181A20]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3 rounded-lg border border-white/15 text-xs font-semibold text-zinc-200 hover:bg-white/5 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Panel Host</span>
            </button>
            <span className="hidden md:inline text-xs text-zinc-400 truncate">
              Mode Pratinjau Host · {stepMeta?.title || `STEP ${initialStepNumber}`}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <select
              aria-label="Pilih paket Step untuk diperiksa"
              value={initialStepNumber}
              onChange={(e) => handleStepSelect(Number(e.target.value))}
              className="min-h-[40px] px-3 rounded-lg bg-[#141519] border border-white/15 text-xs font-semibold text-white whitespace-nowrap"
            >
              {safeSteps.map((st) => (
                <option key={st.stepNumber} value={st.stepNumber}>
                  Step {st.stepNumber}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowKeyAndExplanation((v) => !v)}
              className="min-h-[40px] px-3 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              {showKeyAndExplanation ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {showKeyAndExplanation ? 'Sembunyikan Kunci' : 'Lihat Kunci'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {stepQuestions.length === 0 || !currentQuestion ? (
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-12 text-center space-y-4">
          <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-8 space-y-3">
            <h2 className="text-lg font-bold text-white">
              Belum ada soal pada Step {initialStepNumber}
            </h2>
            <p className="text-sm text-zinc-400">
              Tambahkan soal melalui tab Materi & Soal atau Impor JSON/CSV di Panel Host.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#B91C1C] text-white text-sm font-semibold"
            >
              Kembali ke Panel Host
            </button>
          </div>
        </main>
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left/Center CBT Card Preview */}
          <section className="lg:col-span-8 xl:col-span-9 space-y-4">
            <div className="rounded-2xl bg-white text-zinc-900 border border-zinc-200 shadow-lg overflow-hidden">
              {/* Question Header */}
              <div className="px-5 sm:px-7 py-4 bg-[#FAF9F7] border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm text-zinc-700">
                  <span className="font-bold text-[#991B1B] font-mono-tabular">
                    Soal {safeIndex + 1} / {stepQuestions.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold font-jp text-zinc-900">
                    {SECTION_LABELS[currentQuestion.section]?.jp || currentQuestion.section}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-xs font-mono-tabular text-zinc-500">
                    ID: {currentQuestion.id}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onEditQuestion(currentQuestion)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Soal Ini</span>
                </button>
              </div>

              <div className="p-5 sm:p-7 space-y-6">
                {currentQuestion.audioUrl && (
                  <AudioPlayer
                    audioUrl={currentQuestion.audioUrl}
                    audioScriptJp={currentQuestion.audioScriptJp}
                    playCount={0}
                    onPlayIncrement={() => {}}
                  />
                )}

                {currentQuestion.imageUrl && (
                  <div className="relative rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
                    <img
                      src={currentQuestion.imageUrl}
                      alt={`Gambar soal nomor ${safeIndex + 1}`}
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
                )}

                {/* Japanese Prompt with Red Highlight Targets */}
                <div>
                  <p className="font-jp text-lg sm:text-xl font-medium text-zinc-900 whitespace-pre-line leading-[1.8]">
                    <HighlightedJapaneseText
                      text={currentQuestion.promptJp}
                      highlightTargets={currentQuestion.highlightTargets}
                    />
                  </p>
                </div>

                {/* Options */}
                {currentQuestion.optionImages?.some(Boolean) ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    {currentQuestion.options.map((opt, idx) => {
                      const letter = ['A', 'B', 'C', 'D'][idx];
                      const optImg = currentQuestion.optionImages?.[idx];
                      const isCorrect = idx === currentQuestion.correctIndex;
                      const isPicked = selectedTestAnswer[currentQuestion.id] === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setSelectedTestAnswer((prev) => ({ ...prev, [currentQuestion.id]: idx }))
                          }
                          className={`rounded-xl border p-3 flex flex-col gap-2.5 text-left transition-all ${
                            showKeyAndExplanation && isCorrect
                              ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20'
                              : isPicked
                                ? 'bg-red-50 border-[#B91C1C]'
                                : 'bg-white border-zinc-200 hover:border-zinc-400'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span
                              className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center ${
                                showKeyAndExplanation && isCorrect
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                              }`}
                            >
                              {letter}
                            </span>
                            {showKeyAndExplanation && isCorrect && (
                              <span className="text-[11px] font-bold text-emerald-700">Kunci Benar</span>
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
                              {opt && <span className="font-jp text-sm font-medium">{opt}</span>}
                            </>
                          ) : (
                            opt && (
                              <div className="w-full min-h-[144px] flex-1 rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-3 py-4 flex items-center justify-center">
                                <span className="font-jp text-sm font-medium text-center leading-relaxed">
                                  {opt}
                                </span>
                              </div>
                            )
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    {currentQuestion.options.map((opt, idx) => {
                      const letter = ['A', 'B', 'C', 'D'][idx];
                      const isCorrect = idx === currentQuestion.correctIndex;
                      const isPicked = selectedTestAnswer[currentQuestion.id] === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setSelectedTestAnswer((prev) => ({ ...prev, [currentQuestion.id]: idx }))
                          }
                          className={`w-full min-h-[54px] px-4 py-3.5 rounded-xl border text-left flex items-center justify-between gap-3.5 transition-all ${
                            showKeyAndExplanation && isCorrect
                              ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20 text-zinc-950'
                              : isPicked
                                ? 'bg-red-50 border-[#B91C1C] text-zinc-950'
                                : 'bg-white border-zinc-200 hover:border-zinc-400 text-zinc-800'
                          }`}
                        >
                          <div className="flex items-start gap-3.5">
                            <span
                              className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                                showKeyAndExplanation && isCorrect
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                              }`}
                            >
                              {letter}
                            </span>
                            <span className="font-jp text-base sm:text-[17px] leading-relaxed font-medium">
                              {opt}
                            </span>
                          </div>
                          {showKeyAndExplanation && isCorrect && (
                            <span className="text-xs font-bold text-emerald-700 shrink-0">
                              Kunci Benar
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Host Inspection Box: Key, Explanation, Audio Transcript */}
                {showKeyAndExplanation && (
                  <div className="rounded-xl bg-[#FAF9F7] border border-zinc-200 p-4 space-y-2.5 text-sm">
                    <div className="text-zinc-900">
                      <span className="font-bold">
                        Kunci Jawaban ({['A', 'B', 'C', 'D'][currentQuestion.correctIndex]}):{' '}
                      </span>
                      <span className="font-jp">{currentQuestion.explanation}</span>
                    </div>
                    {currentQuestion.audioScriptJp && (
                      <div className="pt-2 border-t border-zinc-200 text-xs text-zinc-700 space-y-1">
                        <div className="font-semibold text-zinc-900">Transkrip Audio Chōkai:</div>
                        <p className="font-jp whitespace-pre-line leading-relaxed">
                          {currentQuestion.audioScriptJp}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Prev/Next */}
              <div className="px-5 sm:px-7 py-4 bg-[#FAF9F7] border-t border-zinc-200 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-100 disabled:opacity-40 text-zinc-800 text-sm font-semibold flex items-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>
                <span className="text-xs text-zinc-500 font-mono-tabular">
                  {safeIndex + 1} / {stepQuestions.length}
                </span>
                <button
                  type="button"
                  disabled={safeIndex >= stepQuestions.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(stepQuestions.length - 1, i + 1))}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>

          {/* Sidebar Question Navigator */}
          <aside className="lg:col-span-4 xl:col-span-3 rounded-2xl bg-[#1C1E24] border border-white/10 p-5 space-y-4 lg:sticky lg:top-20">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-white">Daftar Nomor Soal</h2>
              <p className="text-xs text-zinc-400 font-mono-tabular">
                Step {initialStepNumber} · {stepQuestions.length} soal
              </p>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {stepQuestions.map((q, idx) => {
                const isCurrent = idx === safeIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`min-h-[40px] rounded-lg border text-xs font-bold font-mono-tabular transition-all ${
                      isCurrent
                        ? 'bg-[#B91C1C] border-red-400 text-white'
                        : 'bg-[#141519] border-white/15 text-zinc-300 hover:border-white/40'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </aside>
        </main>
      )}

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
    </div>
  );
};
