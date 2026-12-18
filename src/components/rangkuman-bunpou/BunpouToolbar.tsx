import React from 'react';
import {
  Bookmark,
  ChevronsDownUp,
  ChevronsUpDown,
  Eye,
  EyeOff,
  ListOrdered,
  Layers,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { BunpouGroupId, BunpouGroupMeta } from '../../data/rangkumanBunpouData';

export type BunpouFilterCategory = 'all' | 'grouped' | 'standalone' | 'unmastered' | 'bookmarked';
export type BunpouSortMode = 'grouped' | 'numeric';

interface BunpouToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filterCategory: BunpouFilterCategory;
  onFilterCategoryChange: (cat: BunpouFilterCategory) => void;
  selectedGroupFilter: BunpouGroupId | 'ALL';
  onSelectedGroupFilterChange: (g: BunpouGroupId | 'ALL') => void;
  sortMode: BunpouSortMode;
  onSortModeChange: (mode: BunpouSortMode) => void;
  practiceMode: boolean;
  onTogglePracticeMode: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onResetFilters: () => void;
  groups: BunpouGroupMeta[];
  visibleCount: number;
  totalCount: number;
  hasActiveFilter: boolean;
  isLight: boolean;
}

export const BunpouToolbar: React.FC<BunpouToolbarProps> = ({
  searchQuery,
  onSearchChange,
  filterCategory,
  onFilterCategoryChange,
  selectedGroupFilter,
  onSelectedGroupFilterChange,
  sortMode,
  onSortModeChange,
  practiceMode,
  onTogglePracticeMode,
  onExpandAll,
  onCollapseAll,
  onResetFilters,
  groups,
  visibleCount,
  totalCount,
  hasActiveFilter,
  isLight,
}) => {
  return (
    <section
      id="bunpou-toolbar-anchor"
      className={`scroll-mt-4 md:scroll-mt-20 rounded-[20px] border p-4 sm:p-5 space-y-3 transition-colors ${
        isLight
          ? 'bg-white border-[#E5E5E2] shadow-[0_2px_10px_-4px_rgba(30,34,56,0.06)]'
          : 'dojo-card border-white/10'
      }`}
    >
      {/* Row 1: Search Bar + Specific Group Select + Practice Mode */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
              isLight ? 'text-[#64748B]' : 'text-zinc-500'
            }`}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nomor (01, 47), pola (〜ばかり, ために), arti, rumus, atau kata di contoh..."
            aria-label="Cari pola bunpou"
            className={`w-full min-h-[42px] pl-10 pr-10 rounded-xl border text-sm focus:outline-none focus:ring-2 transition-all ${
              isLight
                ? 'bg-[#FAFAF9] border-[#E5E5E2] text-[#1E2238] placeholder:text-[#94A3B8] focus:border-[#6366F1] focus:ring-[#6366F1]/15'
                : 'bg-[#0B0D13]/90 border-white/15 text-white placeholder:text-zinc-500 focus:border-red-500 focus:ring-red-500/25'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus pencarian"
              className={`absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg ${
                isLight ? 'text-[#64748B] hover:bg-[#F5F5F4]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedGroupFilter}
            onChange={(e) => onSelectedGroupFilterChange(e.target.value as BunpouGroupId | 'ALL')}
            aria-label="Pilih kelompok spesifik"
            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold ${
              isLight
                ? 'bg-[#FAFAF9] border-[#E5E5E2] text-[#1E2238]'
                : 'bg-[#0B0D13]/90 border-white/15 text-zinc-200'
            }`}
          >
            <option value="ALL">Semua Kelompok</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.id === 'STANDALONE' ? 'Pola Berdiri Sendiri (11)' : `Kelompok ${g.id} (${g.patternNumbers.length})`}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onTogglePracticeMode}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-all ${
              practiceMode
                ? 'bg-[#F59E0B] hover:bg-[#D97706] border-[#F59E0B] text-white shadow-xs'
                : isLight
                  ? 'bg-[#FAFAF9] hover:bg-[#FFFBEB] border-[#E5E5E2] text-[#1E2238]'
                  : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/15 text-zinc-200'
            }`}
          >
            {practiceMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span>
              {practiceMode
                ? 'Mode Latihan: Aktif'
                : 'Mode Latihan (Sembunyikan Arti)'}
            </span>
          </button>
        </div>
      </div>

      {/* Row 2: Filter Chips + Sort Order + Expand/Collapse */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'grouped', label: 'Kelompok A–O' },
              { id: 'standalone', label: 'Berdiri Sendiri' },
              { id: 'unmastered', label: 'Belum Paham' },
              { id: 'bookmarked', label: 'Bookmark' },
            ] as const
          ).map((chip) => {
            const active = filterCategory === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onFilterCategoryChange(chip.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? isLight
                      ? 'bg-[#1E2238] border-[#1E2238] text-white'
                      : 'bg-red-500/25 border-red-400/60 text-red-200'
                    : isLight
                      ? 'bg-[#FAFAF9] hover:bg-[#F5F5F4] border-[#E5E5E2] text-[#64748B] hover:text-[#1E2238]'
                      : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {chip.id === 'bookmarked' && <Bookmark className="w-3.5 h-3.5" />}
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 justify-between xl:justify-end">
          {/* View Order Toggle */}
          <div
            className={`inline-flex items-center p-1 rounded-xl border ${
              isLight ? 'bg-[#FAFAF9] border-[#E5E5E2]' : 'bg-[#0B0D13]/90 border-white/10'
            }`}
          >
            <button
              type="button"
              onClick={() => onSortModeChange('grouped')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                sortMode === 'grouped'
                  ? isLight
                    ? 'bg-[#1E2238] text-white'
                    : 'dojo-btn-primary text-white'
                  : isLight
                    ? 'text-[#64748B] hover:text-[#1E2238]'
                    : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Per Kelompok (A–O)</span>
            </button>
            <button
              type="button"
              onClick={() => onSortModeChange('numeric')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                sortMode === 'numeric'
                  ? isLight
                    ? 'bg-[#1E2238] text-white'
                    : 'dojo-btn-primary text-white'
                  : isLight
                    ? 'text-[#64748B] hover:text-[#1E2238]'
                    : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>Urutan 01–64</span>
            </button>
          </div>

          {sortMode === 'grouped' && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={onExpandAll}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                  isLight
                    ? 'bg-[#FAFAF9] hover:bg-[#F5F5F4] border-[#E5E5E2] text-[#1E2238]'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/15 text-zinc-300'
                }`}
              >
                <ChevronsUpDown className="w-3.5 h-3.5" />
                <span>Buka Semua</span>
              </button>
              <button
                type="button"
                onClick={onCollapseAll}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                  isLight
                    ? 'bg-[#FAFAF9] hover:bg-[#F5F5F4] border-[#E5E5E2] text-[#1E2238]'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/15 text-zinc-300'
                }`}
              >
                <ChevronsDownUp className="w-3.5 h-3.5" />
                <span>Tutup Semua</span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs">
            <span className={`font-mono-tabular ${isLight ? 'text-[#64748B]' : 'text-zinc-400'}`}>
              Menampilkan <strong className={isLight ? 'text-[#1E2238]' : 'text-white'}>{visibleCount}</strong>/{totalCount}
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={onResetFilters}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                  isLight
                    ? 'bg-[#FEF2F2] text-[#FF4F38] hover:bg-[#FEE2E2]'
                    : 'bg-red-500/15 text-red-300 hover:bg-red-500/25'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
