import React from 'react';
import {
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
}

export const BunpouHeader: React.FC<BunpouHeaderProps> = ({
  totalPatterns,
  masteredCount,
  bookmarkedCount,
  activeSubView,
  onChangeSubView,
  isLight,
  onToggleLight,
}) => {
  const progressPct =
    totalPatterns > 0 ? Math.min(100, Math.round((masteredCount / totalPatterns) * 100)) : 0;

  return (
    <section
      className={`relative overflow-hidden rounded-3xl border p-5 sm:p-7 space-y-6 transition-colors ${
        isLight
          ? 'bg-white border-zinc-200 text-zinc-900 shadow-sm'
          : 'dojo-card text-[#F3F4F6]'
      }`}
    >
      {!isLight && (
        <>
          <div className="pointer-events-none absolute -top-24 -right-16 w-64 h-64 rounded-full bg-red-600/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-amber-500/10 blur-3xl" />
        </>
      )}

      {/* Title + Theme Toggle */}
      <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-2">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
              isLight
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-red-500/15 border-red-400/25 text-red-300'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            <span>Referensi Tata Bahasa · JFT-Basic A2</span>
          </div>
          <h1
            className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
              isLight ? 'text-zinc-950' : 'text-white'
            }`}
          >
            Rangkuman Bunpou
          </h1>
          <p className={`text-sm ${isLight ? 'text-zinc-600' : 'text-zinc-300'}`}>
            64 Pola Kalimat JFT-Basic A2 · Dikelompokkan Berdasarkan Kemiripan &amp; Nuansa
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleLight}
          title={isLight ? 'Ganti ke Mode Gelap Dojo' : 'Ganti ke Mode Terang (Ramah Proyektor)'}
          className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 self-start shrink-0 transition-all ${
            isLight
              ? 'bg-zinc-100 hover:bg-zinc-200 border-zinc-300 text-zinc-800'
              : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/15 text-zinc-200'
          }`}
        >
          {isLight ? <Moon className="w-4 h-4 text-zinc-700" /> : <Sun className="w-4 h-4 text-amber-300" />}
          <span>{isLight ? 'Mode Gelap' : 'Mode Terang / Proyektor'}</span>
        </button>
      </div>

      {/* Overview Mini Stat Cards */}
      <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className={`p-3.5 sm:p-4 rounded-2xl border ${
            isLight ? 'bg-zinc-50 border-zinc-200' : 'dojo-subcard'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className={isLight ? 'text-zinc-600 font-medium' : 'text-zinc-400'}>Total Pola</span>
            <BookOpen className={`w-4 h-4 ${isLight ? 'text-red-600' : 'text-red-400'}`} />
          </div>
          <div
            className={`mt-1.5 text-xl sm:text-2xl font-extrabold font-mono-tabular ${
              isLight ? 'text-zinc-950' : 'text-white'
            }`}
          >
            {totalPatterns}
          </div>
          <div className={`text-[11px] mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-500'}`}>
            Nomor asli 01–64 lengkap
          </div>
        </div>

        <div
          className={`p-3.5 sm:p-4 rounded-2xl border ${
            isLight ? 'bg-zinc-50 border-zinc-200' : 'dojo-subcard'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className={isLight ? 'text-zinc-600 font-medium' : 'text-zinc-400'}>Kelompok Mirip</span>
            <Layers className={`w-4 h-4 ${isLight ? 'text-amber-600' : 'text-amber-400'}`} />
          </div>
          <div
            className={`mt-1.5 text-xl sm:text-2xl font-extrabold font-mono-tabular ${
              isLight ? 'text-zinc-950' : 'text-white'
            }`}
          >
            15 <span className="text-sm font-bold">(A–O)</span>
          </div>
          <div className={`text-[11px] mt-0.5 ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
            + 11 Pola Berdiri Sendiri
          </div>
        </div>

        <div
          className={`p-3.5 sm:p-4 rounded-2xl border ${
            isLight ? 'bg-emerald-50/70 border-emerald-200' : 'dojo-subcard'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className={isLight ? 'text-emerald-800 font-medium' : 'text-zinc-400'}>
              Progress Belajar
            </span>
            <CheckCircle2 className={`w-4 h-4 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
          </div>
          <div
            className={`mt-1.5 text-lg sm:text-xl font-extrabold font-mono-tabular ${
              isLight ? 'text-emerald-700' : 'text-emerald-300'
            }`}
          >
            {masteredCount} / {totalPatterns} <span className="text-xs font-semibold">Sudah Paham</span>
          </div>
          <div
            className={`mt-2 w-full h-1.5 rounded-full overflow-hidden ${
              isLight ? 'bg-emerald-200/80' : 'bg-white/10'
            }`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-500"
              style={{ width: `${Math.max(progressPct, masteredCount > 0 ? 4 : 0)}%` }}
            />
          </div>
        </div>

        <div
          className={`p-3.5 sm:p-4 rounded-2xl border ${
            isLight ? 'bg-amber-50/70 border-amber-200' : 'dojo-subcard'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className={isLight ? 'text-amber-800 font-medium' : 'text-zinc-400'}>
              Tersimpan / Bookmark
            </span>
            <Bookmark className={`w-4 h-4 ${isLight ? 'text-amber-600' : 'text-amber-400'}`} />
          </div>
          <div
            className={`mt-1.5 text-xl sm:text-2xl font-extrabold font-mono-tabular ${
              isLight ? 'text-amber-700' : 'text-amber-300'
            }`}
          >
            {bookmarkedCount} <span className="text-sm font-bold">Pola</span>
          </div>
          <div className={`text-[11px] mt-0.5 ${isLight ? 'text-amber-700/80' : 'text-zinc-500'}`}>
            Tersimpan di perangkat Anda
          </div>
        </div>
      </div>

      {/* Main Sub-View Tabs */}
      <div
        className={`relative flex flex-wrap items-center gap-2 p-1.5 rounded-2xl border ${
          isLight ? 'bg-zinc-100 border-zinc-200' : 'bg-[#0B0D13]/90 border-white/[0.08]'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeSubView('patterns')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all ${
            activeSubView === 'patterns'
              ? 'dojo-btn-primary text-white'
              : isLight
                ? 'text-zinc-700 hover:bg-white'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Materi Bunpou (64 Pola)</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeSubView('conjugation')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all ${
            activeSubView === 'conjugation'
              ? 'dojo-btn-primary text-white'
              : isLight
                ? 'text-zinc-700 hover:bg-white'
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
