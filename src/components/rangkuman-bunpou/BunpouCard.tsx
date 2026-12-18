import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Lightbulb,
} from 'lucide-react';
import type { BunpouPattern } from '../../data/rangkumanBunpouData';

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

  // Reset per-card reveals when global Practice Mode toggles
  useEffect(() => {
    setRevealedMeaning(false);
    setRevealedExampleIdx({});
  }, [practiceMode]);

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

  const meaningHidden = practiceMode && !revealedMeaning;

  return (
    <article
      id={`bunpou-card-${pattern.code}`}
      className={`scroll-mt-4 md:scroll-mt-20 rounded-2xl border p-4 sm:p-6 flex flex-col justify-between gap-4 transition-all duration-300 ${
        isHighlighted
          ? isLight
            ? 'bg-red-50/70 border-red-500 ring-2 ring-red-500/30 shadow-md'
            : 'bg-gradient-to-b from-[#2A171C] to-[#131722] border-red-500 ring-2 ring-red-500/35 shadow-[0_14px_36px_-14px_rgba(239,68,68,0.6)]'
          : isMastered
            ? isLight
              ? 'bg-white border-emerald-300 shadow-xs'
              : 'bg-gradient-to-b from-[#13201B]/95 to-[#11151F]/95 border-emerald-500/35'
            : isLight
              ? 'bg-white border-zinc-200 hover:border-zinc-300 shadow-xs'
              : 'dojo-card hover:border-white/20'
      }`}
    >
      <div className="space-y-4">
        {/* Card Header Row: Number Badge + Group Pill + Action Buttons */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold font-mono-tabular ${
                isMastered
                  ? isLight
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : isLight
                    ? 'bg-red-600 text-white'
                    : 'bg-red-500/20 text-red-300 border border-red-400/35'
              }`}
            >
              #{pattern.code}
            </span>
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                pattern.groupId === 'STANDALONE'
                  ? isLight
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-indigo-500/15 border-indigo-400/25 text-indigo-300'
                  : isLight
                    ? 'bg-zinc-100 border-zinc-200 text-zinc-700'
                    : 'bg-white/[0.05] border-white/10 text-zinc-300'
              }`}
            >
              {pattern.groupLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmark(pattern.number)}
              aria-label={isBookmarked ? `Hapus bookmark pola ${pattern.code}` : `Bookmark pola ${pattern.code}`}
              aria-pressed={isBookmarked}
              title={isBookmarked ? 'Tersimpan di Bookmark' : 'Simpan ke Bookmark'}
              className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl border inline-flex items-center justify-center transition-all ${
                isBookmarked
                  ? isLight
                    ? 'bg-amber-100 border-amber-400 text-amber-700'
                    : 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : isLight
                    ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-500'
                    : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-zinc-400 hover:text-white'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => onToggleMastered(pattern.number)}
              aria-pressed={isMastered}
              title={isMastered ? 'Tandai belum paham' : 'Tandai sudah paham'}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                isMastered
                  ? isLight
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : isLight
                    ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                    : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-zinc-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{isMastered ? 'Paham' : 'Tandai Paham'}</span>
            </button>
          </div>
        </div>

        {/* Bold Japanese Pattern Title */}
        <h3
          className={`font-jp text-xl sm:text-[22px] font-extrabold leading-relaxed tracking-tight ${
            isLight ? 'text-zinc-950' : 'text-white'
          }`}
        >
          {pattern.titleJp}
        </h3>

        {/* Highlighted Formula Box */}
        <div
          className={`rounded-xl border p-3 sm:p-3.5 space-y-1 ${
            isLight
              ? 'bg-zinc-50 border-zinc-200'
              : 'bg-[#0B0D13]/85 border-white/[0.09]'
          }`}
        >
          <span
            className={`inline-block text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded ${
              isLight ? 'bg-red-100 text-red-700' : 'bg-red-500/20 text-red-300'
            }`}
          >
            RUMUS
          </span>
          <p
            className={`font-jp text-xs sm:text-sm font-semibold leading-relaxed ${
              isLight ? 'text-zinc-800' : 'text-zinc-200'
            }`}
          >
            {pattern.formula}
          </p>
        </div>

        {/* Short Meaning (connected to Practice Mode) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                isLight ? 'text-zinc-500' : 'text-zinc-400'
              }`}
            >
              Arti Singkat
            </span>
            {practiceMode && (
              <button
                type="button"
                onClick={() => setRevealedMeaning((v) => !v)}
                className={`text-[11px] font-semibold inline-flex items-center gap-1 px-2 py-0.5 rounded-md ${
                  isLight
                    ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                    : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                }`}
              >
                {meaningHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>{meaningHidden ? 'Lihat Arti / Terjemahan' : 'Sembunyikan'}</span>
              </button>
            )}
          </div>

          {meaningHidden ? (
            <button
              type="button"
              onClick={() => setRevealedMeaning(true)}
              className={`w-full text-left px-3 py-2 rounded-xl border border-dashed text-xs font-semibold transition-all ${
                isLight
                  ? 'bg-amber-50/70 border-amber-300 text-amber-800 hover:bg-amber-100/70'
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
                isLight ? 'text-red-700' : 'text-amber-300'
              }`}
            >
              {pattern.meaning}
            </p>
          )}
        </div>

        {/* Explanation / Cara Pakai */}
        <p
          className={`text-xs sm:text-sm leading-relaxed max-w-prose ${
            isLight ? 'text-zinc-700' : 'text-zinc-300'
          }`}
        >
          {pattern.explanation}
        </p>

        {/* Example Sentences */}
        <div className="space-y-2 pt-1">
          <div
            className={`text-[11px] font-bold uppercase tracking-wider ${
              isLight ? 'text-zinc-500' : 'text-zinc-400'
            }`}
          >
            Contoh Kalimat ({pattern.examples.length})
          </div>

          <div className="space-y-2">
            {pattern.examples.map((ex, idx) => {
              const exHidden = practiceMode && !revealedExampleIdx[idx];
              const isCopied = copiedIdx === idx;

              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-3 sm:p-3.5 space-y-1.5 transition-colors ${
                    isLight
                      ? 'bg-zinc-50/90 border-zinc-200'
                      : 'bg-[#0B0D13]/75 border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <p
                      className={`font-jp text-[15px] sm:text-base font-semibold leading-relaxed ${
                        isLight ? 'text-zinc-950' : 'text-white'
                      }`}
                    >
                      <span
                        className={`inline-block font-mono-tabular text-xs font-bold mr-1.5 ${
                          isLight ? 'text-red-600' : 'text-red-400'
                        }`}
                      >
                        {idx + 1}.
                      </span>
                      {ex.jp}
                    </p>

                    <button
                      type="button"
                      onClick={() => void handleCopy(ex.jp, idx)}
                      aria-label={`Salin contoh kalimat ${idx + 1}`}
                      title="Salin kalimat Jepang"
                      className={`min-h-[34px] min-w-[34px] px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-all ${
                        isCopied
                          ? isLight
                            ? 'bg-emerald-100 border-emerald-300 text-emerald-700'
                            : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                          : isLight
                            ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-600'
                            : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span className="hidden sm:inline">{isCopied ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>

                  {exHidden ? (
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedExampleIdx((prev) => ({ ...prev, [idx]: true }))
                      }
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg border border-dashed text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                        isLight
                          ? 'bg-amber-50/70 border-amber-300 text-amber-800 hover:bg-amber-100/70'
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
                          isLight ? 'text-zinc-600' : 'text-zinc-400'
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
                            isLight ? 'text-zinc-500' : 'text-zinc-400'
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

      {/* Special Nuance Mini-Callout (No. 17 & No. 46) */}
      {pattern.nuanceCallout && (
        <div
          className={`rounded-xl border border-l-4 p-3.5 flex items-start gap-2.5 text-xs leading-relaxed ${
            isLight
              ? 'bg-amber-50 border-amber-200 border-l-amber-500 text-amber-950'
              : 'bg-amber-950/30 border-amber-500/30 border-l-amber-400 text-amber-100'
          }`}
        >
          <Lightbulb
            className={`w-4 h-4 shrink-0 mt-0.5 ${isLight ? 'text-amber-600' : 'text-amber-300'}`}
          />
          <div>
            <span className="font-bold block mb-0.5">Catatan Nuansa:</span>
            <span className="font-jp">{pattern.nuanceCallout}</span>
          </div>
        </div>
      )}
    </article>
  );
};
