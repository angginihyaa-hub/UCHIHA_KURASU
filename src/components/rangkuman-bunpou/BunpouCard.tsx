import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  HelpCircle,
  Lightbulb,
  Square,
  Volume2,
} from 'lucide-react';
import type { BunpouPattern } from '../../data/rangkumanBunpouData';
import {
  isSpeechSupported,
  PATTERN_ROMAJI,
  speakJapaneseSentence,
  splitJapaneseWithFurigana,
  stopJapaneseSpeech,
} from '../../utils/bunpouReading';

interface BunpouCardProps {
  pattern: BunpouPattern;
  isMastered: boolean;
  isBookmarked: boolean;
  practiceMode: boolean;
  isHighlighted?: boolean;
  isLight: boolean;
  onToggleMastered: (num: number) => void;
  onToggleBookmark: (num: number) => void;
}

const RubySentence: React.FC<{ text: string }> = ({ text }) => {
  const segments = splitJapaneseWithFurigana(text);
  return (
    <>
      {segments.map((seg, i) =>
        seg.rt ? (
          <ruby key={i}>
            {seg.text}
            <rt>{seg.rt}</rt>
          </ruby>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        ),
      )}
    </>
  );
};

export const BunpouCard: React.FC<BunpouCardProps> = ({
  pattern,
  isMastered,
  isBookmarked,
  practiceMode,
  isHighlighted = false,
  isLight,
  onToggleMastered,
  onToggleBookmark,
}) => {
  const [revealedMeaning, setRevealedMeaning] = useState(false);
  const [revealedExampleIdx, setRevealedExampleIdx] = useState<Record<number, boolean>>({});
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [selfCheckOpen, setSelfCheckOpen] = useState(false);
  const [selfCheckRevealed, setSelfCheckRevealed] = useState(false);

  const speechAvailable = isSpeechSupported();

  // Reset per-card reveals when global Practice Mode toggles
  useEffect(() => {
    setRevealedMeaning(false);
    setRevealedExampleIdx({});
  }, [practiceMode]);

  useEffect(() => {
    return () => {
      stopJapaneseSpeech();
    };
  }, []);

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      window.setTimeout(() => {
        setCopiedIdx((prev) => (prev === idx ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  };

  const handleToggleAudio = (text: string, idx: number) => {
    if (speakingIdx === idx) {
      stopJapaneseSpeech();
      setSpeakingIdx(null);
      return;
    }
    setSpeakingIdx(idx);
    const started = speakJapaneseSentence(text, () => {
      setSpeakingIdx((cur) => (cur === idx ? null : cur));
    });
    if (!started) setSpeakingIdx(null);
  };

  const meaningHidden = practiceMode && !revealedMeaning;
  const romaji = PATTERN_ROMAJI[pattern.number];
  const primaryExample = pattern.examples[0];

  // Parse formula clauses by "|" and "+" for clean JetBrains Mono token chips without altering any characters
  const formulaClauses = pattern.formula.split('｜').map((clause) => clause.trim());

  return (
    <article
      id={`bunpou-card-${pattern.code}`}
      className={`scroll-mt-4 md:scroll-mt-20 rounded-[20px] border p-5 sm:p-6 flex flex-col justify-between gap-5 transition-all duration-300 ${
        isHighlighted
          ? isLight
            ? 'bg-white border-[#FF4F38] ring-2 ring-[#FF4F38]/25 shadow-[0_12px_28px_-12px_rgba(255,79,56,0.35)]'
            : 'bg-gradient-to-b from-[#2A171C] to-[#131722] border-red-500 ring-2 ring-red-500/35 shadow-[0_14px_36px_-14px_rgba(239,68,68,0.6)]'
          : isMastered
            ? isLight
              ? 'bg-white border-[#10B981]/50 shadow-[0_2px_10px_-4px_rgba(16,185,129,0.12)]'
              : 'bg-gradient-to-b from-[#13201B]/95 to-[#11151F]/95 border-emerald-500/35'
            : isLight
              ? 'bg-white border-[#E5E5E2] hover:border-[#D4D4CE] shadow-[0_2px_10px_-4px_rgba(30,34,56,0.06)]'
              : 'dojo-card hover:border-white/20'
      }`}
    >
      <div className="space-y-4">
        {/* Card Editorial Header: Level/Chapter Pill + Persisted Bookmark & Mastered Toggles */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold font-mono-tabular ${
                isMastered
                  ? isLight
                    ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : isLight
                    ? 'bg-[#1E2238] text-white'
                    : 'bg-red-500/20 text-red-300 border border-red-400/35'
              }`}
            >
              #{pattern.code}
            </span>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                pattern.groupId === 'STANDALONE'
                  ? isLight
                    ? 'bg-[#EEF2FF] border-[#E0E7FF] text-[#6366F1]'
                    : 'bg-indigo-500/15 border-indigo-400/25 text-indigo-300'
                  : isLight
                    ? 'bg-[#FAFAF9] border-[#E5E5E2] text-[#64748B]'
                    : 'bg-white/[0.05] border-white/10 text-zinc-300'
              }`}
            >
              A2 · {pattern.groupLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmark(pattern.number)}
              aria-label={isBookmarked ? `Hapus bookmark pola ${pattern.code}` : `Bookmark pola ${pattern.code}`}
              aria-pressed={isBookmarked}
              title={isBookmarked ? 'Tersimpan di Bookmark' : 'Simpan ke Bookmark'}
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-xl border inline-flex items-center justify-center transition-all ${
                isBookmarked
                  ? isLight
                    ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                    : 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : isLight
                    ? 'bg-[#FAFAF9] hover:bg-[#FFFBEB] border-[#E5E5E2] text-[#64748B]'
                    : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-zinc-400 hover:text-white'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-[#F59E0B] text-[#F59E0B]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => onToggleMastered(pattern.number)}
              aria-pressed={isMastered}
              title={isMastered ? 'Tandai belum paham' : 'Tandai sudah paham'}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                isMastered
                  ? isLight
                    ? 'bg-[#10B981] border-[#10B981] text-white'
                    : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : isLight
                    ? 'bg-[#FAFAF9] hover:bg-[#F5F5F4] border-[#E5E5E2] text-[#1E2238]'
                    : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-zinc-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{isMastered ? 'Paham' : 'Tandai Paham'}</span>
            </button>
          </div>
        </div>

        {/* Pattern Hero Block: Noto Sans JP + Romaji + Indonesian Meaning */}
        <div
          className={`pb-4 border-b space-y-2 ${
            isLight ? 'border-[#E5E5E2]' : 'border-white/[0.08]'
          }`}
        >
          <div
            className={`text-[11px] font-bold uppercase tracking-wider font-mono-tabular ${
              isLight ? 'text-[#64748B]' : 'text-zinc-400'
            }`}
          >
            Pola Kalimat
          </div>

          <h3
            className={`font-jp text-xl sm:text-2xl font-extrabold leading-relaxed tracking-tight ${
              isLight ? 'text-[#1E2238]' : 'text-white'
            }`}
          >
            {pattern.titleJp}
          </h3>

          {romaji && (
            <p
              className={`text-xs font-mono-tabular italic ${
                isLight ? 'text-[#64748B]' : 'text-zinc-400'
              }`}
            >
              {romaji}
            </p>
          )}

          {/* Indonesian Meaning */}
          <div className="pt-1">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  isLight ? 'text-[#64748B]' : 'text-zinc-400'
                }`}
              >
                Arti Bahasa Indonesia
              </span>
              {practiceMode && (
                <button
                  type="button"
                  onClick={() => setRevealedMeaning((v) => !v)}
                  className={`text-[11px] font-semibold inline-flex items-center gap-1 px-2 py-0.5 rounded-md ${
                    isLight
                      ? 'bg-[#FEF3C7] text-[#B45309] hover:bg-[#FDE68A]'
                      : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                  }`}
                >
                  {meaningHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  <span>{meaningHidden ? 'Lihat Arti' : 'Sembunyikan'}</span>
                </button>
              )}
            </div>

            {meaningHidden ? (
              <button
                type="button"
                onClick={() => setRevealedMeaning(true)}
                className={`w-full text-left px-3 py-2 rounded-xl border border-dashed text-xs font-semibold transition-all ${
                  isLight
                    ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#B45309] hover:bg-[#FEF3C7]'
                    : 'bg-amber-500/10 border-amber-400/35 text-amber-200 hover:bg-amber-500/15'
                }`}
              >
                <span className="blur-[4px] select-none mr-2" aria-hidden="true">
                  {pattern.meaning}
                </span>
                <span className="inline-flex items-center gap-1 underline">
                  Klik untuk Lihat Arti
                </span>
              </button>
            ) : (
              <p
                className={`text-sm sm:text-base font-bold leading-snug ${
                  isLight ? 'text-[#FF4F38]' : 'text-amber-300'
                }`}
              >
                {pattern.meaning}
              </p>
            )}
          </div>
        </div>

        {/* Editorial Formula Box with 1px solid #E5E5E2 hairline & JetBrains Mono tokens */}
        <div
          className={`rounded-2xl border p-3.5 sm:p-4 space-y-2 ${
            isLight
              ? 'bg-[#FAFAF9] border-[#E5E5E2]'
              : 'bg-[#0B0D13]/85 border-white/[0.09]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-block text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md font-mono-tabular ${
                isLight
                  ? 'bg-[#EEF2FF] text-[#6366F1]'
                  : 'bg-red-500/20 text-red-300'
              }`}
            >
              FORMULA / RUMUS
            </span>
          </div>

          <div className="space-y-1.5">
            {formulaClauses.map((clause, cIdx) => {
              const parts = clause.split(' + ');
              return (
                <div key={cIdx} className="flex flex-wrap items-center gap-1.5">
                  {parts.map((part, pIdx) => (
                    <React.Fragment key={pIdx}>
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs sm:text-[13px] font-mono-tabular font-semibold leading-snug ${
                          isLight
                            ? 'bg-white border-[#E5E5E2] text-[#1E2238]'
                            : 'bg-white/[0.04] border-white/12 text-zinc-100'
                        }`}
                      >
                        <span className="font-jp">{part}</span>
                      </span>
                      {pIdx < parts.length - 1 && (
                        <span
                          className={`font-mono-tabular text-xs font-extrabold px-0.5 ${
                            isLight ? 'text-[#6366F1]' : 'text-red-400'
                          }`}
                        >
                          +
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        {/* Example Sentences with <ruby>/<rt> Furigana, Optional Audio Button & Translation */}
        <div className="space-y-2.5">
          <div
            className={`text-[11px] font-bold uppercase tracking-wider font-mono-tabular ${
              isLight ? 'text-[#64748B]' : 'text-zinc-400'
            }`}
          >
            Contoh Kalimat ({pattern.examples.length})
          </div>

          <div className="space-y-2.5">
            {pattern.examples.map((ex, idx) => {
              const exHidden = practiceMode && !revealedExampleIdx[idx];
              const isCopied = copiedIdx === idx;
              const isSpeaking = speakingIdx === idx;

              return (
                <div
                  key={idx}
                  className={`rounded-2xl border p-3.5 sm:p-4 space-y-2 transition-colors ${
                    isLight
                      ? 'bg-[#FAFAF9] border-[#E5E5E2]'
                      : 'bg-[#0B0D13]/75 border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div
                      className={`font-jp-ruby text-[15px] sm:text-[17px] font-semibold leading-[2.15] ${
                        isLight ? 'text-[#1E2238]' : 'text-white'
                      }`}
                    >
                      <span
                        className={`inline-block font-mono-tabular text-[11px] font-bold mr-2 px-1.5 py-0.5 rounded ${
                          isLight ? 'bg-[#EEF2FF] text-[#6366F1]' : 'text-red-400'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <RubySentence text={ex.jp} />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 pt-1">
                      {speechAvailable && (
                        <button
                          type="button"
                          onClick={() => handleToggleAudio(ex.jp, idx)}
                          aria-label={
                            isSpeaking
                              ? `Hentikan audio contoh ${idx + 1}`
                              : `Putar audio contoh ${idx + 1}`
                          }
                          title={isSpeaking ? 'Hentikan Audio' : 'Dengarkan Pengucapan (JP)'}
                          className={`min-h-[34px] min-w-[34px] px-2 rounded-lg border inline-flex items-center justify-center transition-all ${
                            isSpeaking
                              ? 'bg-[#FF4F38] border-[#FF4F38] text-white'
                              : isLight
                                ? 'bg-white hover:bg-[#EEF2FF] border-[#E5E5E2] text-[#6366F1]'
                                : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/10 text-indigo-300'
                          }`}
                        >
                          {isSpeaking ? (
                            <Square className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleCopy(ex.jp, idx)}
                        aria-label={`Salin contoh kalimat ${idx + 1}`}
                        title="Salin kalimat Jepang"
                        className={`min-h-[34px] min-w-[34px] px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-all ${
                          isCopied
                            ? isLight
                              ? 'bg-[#ECFDF5] border-[#10B981]/40 text-[#059669]'
                              : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                            : isLight
                              ? 'bg-white hover:bg-[#F5F5F4] border-[#E5E5E2] text-[#64748B]'
                              : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span className="hidden sm:inline">{isCopied ? 'Tersalin' : 'Salin'}</span>
                      </button>
                    </div>
                  </div>

                  {exHidden ? (
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedExampleIdx((prev) => ({ ...prev, [idx]: true }))
                      }
                      className={`w-full text-left px-3 py-1.5 rounded-xl border border-dashed text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                        isLight
                          ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#B45309] hover:bg-[#FEF3C7]'
                          : 'bg-amber-500/10 border-amber-400/30 text-amber-200 hover:bg-amber-500/15'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>Lihat Arti / Terjemahan</span>
                    </button>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-xs sm:text-sm leading-relaxed ${
                          isLight ? 'text-[#64748B]' : 'text-zinc-400'
                        }`}
                      >
                        {ex.id}
                      </p>
                      {practiceMode && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedExampleIdx((prev) => ({ ...prev, [idx]: false }))
                          }
                          className={`text-[11px] font-semibold shrink-0 underline ${
                            isLight ? 'text-[#64748B]' : 'text-zinc-400'
                          }`}
                        >
                          Tutup
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Usage / Nuance Callout Card with Lightbulb Icon + Optional Quick Self-Check */}
      <div className="space-y-2.5">
        <div
          className={`rounded-2xl border border-l-4 p-3.5 sm:p-4 flex items-start gap-3 text-xs sm:text-sm leading-relaxed ${
            isLight
              ? 'bg-[#FFFBEB]/65 border-[#E5E5E2] border-l-[#F59E0B] text-[#1E2238]'
              : 'bg-amber-950/25 border-white/10 border-l-amber-400 text-zinc-200'
          }`}
        >
          <Lightbulb
            className={`w-4 h-4 shrink-0 mt-0.5 ${isLight ? 'text-[#F59E0B]' : 'text-amber-300'}`}
          />
          <div className="space-y-2 min-w-0">
            <div>
              <span
                className={`text-[11px] font-bold uppercase tracking-wider block mb-0.5 ${
                  isLight ? 'text-[#B45309]' : 'text-amber-300'
                }`}
              >
                Catatan Penggunaan
              </span>
              <p className={`text-xs sm:text-[13px] leading-relaxed ${isLight ? 'text-[#334155]' : 'text-zinc-300'}`}>
                {pattern.explanation}
              </p>
            </div>

            {pattern.nuanceCallout && (
              <div
                className={`pt-2 border-t text-xs ${
                  isLight ? 'border-[#FDE68A] text-[#92400E]' : 'border-amber-500/25 text-amber-100'
                }`}
              >
                <span className="font-bold block mb-0.5">Nuansa Khusus:</span>
                <span className="font-jp">{pattern.nuanceCallout}</span>
              </div>
            )}
          </div>
        </div>

        {/* Quick Self-Check Block (when example data exists) */}
        {primaryExample && (
          <div
            className={`rounded-2xl border overflow-hidden ${
              isLight ? 'bg-[#FAFAF9] border-[#E5E5E2]' : 'bg-[#0B0D13]/75 border-white/10'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setSelfCheckOpen((v) => !v);
                setSelfCheckRevealed(false);
              }}
              className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold transition-colors ${
                isLight
                  ? 'text-[#1E2238] hover:bg-[#F5F5F4]'
                  : 'text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <HelpCircle className={`w-3.5 h-3.5 ${isLight ? 'text-[#6366F1]' : 'text-indigo-300'}`} />
                <span>Cek Pemahaman Cepat</span>
              </span>
              {selfCheckOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#64748B]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
              )}
            </button>

            {selfCheckOpen && (
              <div
                className={`px-3.5 pb-3.5 pt-2 border-t space-y-2.5 text-xs ${
                  isLight ? 'border-[#E5E5E2] bg-white' : 'border-white/10'
                }`}
              >
                <p className={isLight ? 'text-[#64748B]' : 'text-zinc-400'}>
                  Coba artikan kalimat berikut sebelum membuka jawaban:
                </p>
                <div
                  className={`font-jp-ruby text-sm font-bold leading-[2.1] ${
                    isLight ? 'text-[#1E2238]' : 'text-white'
                  }`}
                >
                  <RubySentence text={primaryExample.jp} />
                </div>

                {!selfCheckRevealed ? (
                  <button
                    type="button"
                    onClick={() => setSelfCheckRevealed(true)}
                    className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                      isLight
                        ? 'bg-[#EEF2FF] text-[#6366F1] hover:bg-[#E0E7FF]'
                        : 'bg-indigo-500/20 text-indigo-300'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Periksa Jawaban</span>
                  </button>
                ) : (
                  <div
                    className={`p-2.5 rounded-xl border space-y-1.5 ${
                      isLight
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                        : 'bg-emerald-950/30 border-emerald-500/35 text-emerald-200'
                    }`}
                  >
                    <div className="font-bold">Arti: {primaryExample.id}</div>
                    <div className="text-[11px] opacity-90">Pola: {pattern.meaning}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
