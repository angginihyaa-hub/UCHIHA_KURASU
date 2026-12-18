import React from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Layers,
  Moon,
  Sun,
  Table2,
} from 'lucide-react';

export type BunpouSubView = 'patterns' | 'conjugation';

interface BunpouHeaderProps {
  totalPatterns: number;
  masteredCount: number;
  bookmarkedCount: number;
  activeSubView: BunpouSubView;
  onChangeSubView: (view: BunpouSubView) => void;
  isLight: boolean;
  onToggleLight: () => void;
  onBack?: () => void;
  isBookmarkFilterActive?: boolean;
  onToggleBookmarkFilter?: () => void;
}

export const BunpouHeader: React.FC<BunpouHeaderProps> = ({
  totalPatterns,
  masteredCount,
  bookmarkedCount,
  activeSubView,
  onChangeSubView,
  isLight,
  onToggleLight,
  onBack,
  isBookmarkFilterActive = false,
  onToggleBookmarkFilter,
}) => {
  const progressPct =
    totalPatterns > 0 ? Math.min(100, Math.round((masteredCount / totalPatterns) * 100)) : 0;

  return (
    <section
      className={`relative overflow-hidden rounded-[20px] border p-5 sm:p-6 space-y-5 transition-colors ${
        isLight
          ? 'bg-white border-[#E5E5E2] text-[#1E2238] shadow-[0_2px_10px_-4px_rgba(30,34,56,0.06)]'
          : 'dojo-card text-[#F3F4F6]'
      }`}
    >
      {/* Top Editorial Bar: Back Action, Level/Chapter Pill, Persisted Bookmark Toggle & Theme Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali ke Dashboard"
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors shrink-0 ${
                isLight
                  ? 'bg-[#FAFAF9] hover:bg-[#F5F5F4] border-[#E5E5E2] text-[#1E2238]'
                  : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/15 text-zinc-200'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali</span>
            </button>
          )}

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold font-mono-tabular border ${
              isLight
                ? 'bg-[#EEF2FF] border-[#E0E7FF] text-[#6366F1]'
                : 'bg-indigo-500/15 border-indigo-400/30 text-indigo-300'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            <span>JFT-Basic A2 · Bab A–O</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleBookmarkFilter && (
            <button
              type="button"
              onClick={onToggleBookmarkFilter}
              aria-pressed={isBookmarkFilterActive}
              title="Tampilkan pola yang di-bookmark"
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all font-mono-tabular ${
                isBookmarkFilterActive
                  ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                  : isLight
                    ? 'bg-[#FAFAF9] hover:bg-[#FFFBEB] border-[#E5E5E2] text-[#1E2238]'
                    : 'bg-white/[0.05] hover:bg-amber-500/15 border-white/15 text-zinc-200'
              }`}
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${
                  isBookmarkFilterActive || bookmarkedCount > 0
                    ? 'text-[#F59E0B] fill-[#F59E0B]'
                    : ''
                }`}
              />
              <span>{bookmarkedCount}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleLight}
            title={isLight ? 'Ganti ke Mode Gelap Dojo' : 'Ganti ke Mode Editorial Terang'}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              isLight
                ? 'bg-[#FAFAF9] hover:bg-[#F5F5F4] border-[#E5E5E2] text-[#64748B] hover:text-[#1E2238]'
                : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/15 text-zinc-200'
            }`}
          >
            {isLight ? (
              <Moon className="w-3.5 h-3.5" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-300" />
            )}
            <span className="hidden sm:inline">{isLight ? 'Mode Gelap' : 'Mode Editorial'}</span>
          </button>
        </div>
      </div>

      {/* Editorial Title */}
      <div className="space-y-1.5">
        <h1
          className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
            isLight ? 'text-[#1E2238]' : 'text-white'
          }`}
        >
          Rangkuman Bunpou
        </h1>
        <p className={`text-xs sm:text-sm ${isLight ? 'text-[#64748B]' : 'text-zinc-300'}`}>
          64 Pola Kalimat JFT-Basic A2 · Dikelompokkan Berdasarkan Kemiripan &amp; Nuansa
        </p>
      </div>

      {/* Overview Mini Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className={`p-3.5 sm:p-4 rounded-2xl border ${
            isLight ? 'bg-[#FAFAF9] border-[#E5E5E2]' : 'dojo-subcard'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className={isLight ? 'text-[#64748B] font-medium' : 'text-zinc-400'}>Total Pola</span>
            <BookOpen className={`w-4 h-4 ${isLight ? 'text-[#FF4F38]' : 'text-red-400'}`} />
          </div>
          <div
            className={`mt-1.5 text-xl sm:text-2xl font-extrabold font-mono-tabular ${
              isLight ? 'text-[#1E2238]' : 'text-white'
            }`}
          >
            {totalPatterns}
          </div>
          <div className={`text-[11px] mt-0.5 ${isLight ? 'text-[#64748B]' : 'text-zinc-500'}`}>
            Nomor asli 01–64 lengkap
          </div>
        </div>

        <div
          className={`p-3.5 sm:p-4 rounded-2xl border ${
            isLight ? 'bg-[#FAFAF9] border-[#E5E5E2]' : 'dojo-subcard'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className={isLight ? 'text-[#64748B] font-medium' : 'text-zinc-400'}>Kelompok Mirip</span>
            <Layers className={`w-4 h-4 ${isLight ? 'text-[#6366F1]' : 'text-amber-400'}`} />
          </div>
          <div
            className={`mt-1.5 text-xl sm:text-2xl font-extrabold font-mono-tabular ${
              isLight ? 'text-[#1E2238]' : 'text-white'
            }`}
          >
            15 <span className="text-sm font-bold">(A–O)</span>
          </div>
          <div className={`text-[11px] mt-0.5 ${isLight ? 'text-[#64748B]' : 'text-zinc-400'}`}>
            + 11 Pola Berdiri Sendiri
          </div>
        </div>

        <div
          className={`p-3.5 sm:p-4 rounded-2xl border ${
            isLight ? 'bg-[#ECFDF5] border-[#A7F3D0]' : 'dojo-subcard'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className={isLight ? 'text-[#065F46] font-semibold' : 'text-zinc-400'}>
              Progress Belajar
            </span>
            <CheckCircle2 className={`w-4 h-4 ${isLight ? 'text-[#10B981]' : 'text-emerald-400'}`} />
          </div>
          <div
            className={`mt-1.5 text-lg sm:text-xl font-extrabold font-mono-tabular ${
              isLight ? 'text-[#059669]' : 'text-emerald-300'
            }`}
          >
            {masteredCount} / {totalPatterns} <span className="text-xs font-semibold">Paham</span>
          </div>
          <div
            className={`mt-2 w-full h-1.5 rounded-full overflow-hidden ${
              isLight ? 'bg-[#D1FAE5]' : 'bg-white/10'
            }`}
          >
            <div
              className="h-full rounded-full bg-[#10B981] transition-all duration-500"
              style={{ width: `${Math.max(progressPct, masteredCount > 0 ? 4 : 0)}%` }}
            />
          </div>
        </div>

        <div
          className={`p-3.5 sm:p-4 rounded-2xl border ${
            isLight ? 'bg-[#FFFBEB] border-[#FDE68A]' : 'dojo-subcard'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className={isLight ? 'text-[#92400E] font-semibold' : 'text-zinc-400'}>
              Bookmark
            </span>
            <Bookmark className={`w-4 h-4 ${isLight ? 'text-[#F59E0B] fill-[#F59E0B]' : 'text-amber-400'}`} />
          </div>
          <div
            className={`mt-1.5 text-xl sm:text-2xl font-extrabold font-mono-tabular ${
              isLight ? 'text-[#B45309]' : 'text-amber-300'
            }`}
          >
            {bookmarkedCount} <span className="text-sm font-bold">Pola</span>
          </div>
          <div className={`text-[11px] mt-0.5 ${isLight ? 'text-[#92400E]/80' : 'text-zinc-500'}`}>
            Tersimpan di perangkat
          </div>
        </div>
      </div>

      {/* Main Sub-View Tabs */}
      <div
        className={`flex flex-wrap items-center gap-2 p-1.5 rounded-2xl border ${
          isLight ? 'bg-[#FAFAF9] border-[#E5E5E2]' : 'bg-[#0B0D13]/90 border-white/[0.08]'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeSubView('patterns')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all ${
            activeSubView === 'patterns'
              ? isLight
                ? 'bg-[#1E2238] text-white shadow-xs'
                : 'dojo-btn-primary text-white'
              : isLight
                ? 'text-[#64748B] hover:text-[#1E2238] hover:bg-white'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Materi Bunpou (64 Pola)</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeSubView('conjugation')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all ${
            activeSubView === 'conjugation'
              ? isLight
                ? 'bg-[#1E2238] text-white shadow-xs'
                : 'dojo-btn-primary text-white'
              : isLight
                ? 'text-[#64748B] hover:text-[#1E2238] hover:bg-white'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <Table2 className="w-4 h-4" />
          <span>Referensi Perubahan Kata Kerja</span>
        </button>
      </div>
    </section>
  );
};
