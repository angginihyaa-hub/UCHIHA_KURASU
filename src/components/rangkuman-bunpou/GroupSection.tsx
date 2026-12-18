import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { BunpouGroupMeta, BunpouPattern } from '../../data/rangkumanBunpouData';
import { BunpouCard } from './BunpouCard';
import { NuanceComparisonBox } from './NuanceComparisonBox';

interface GroupSectionProps {
  group: BunpouGroupMeta;
  patterns: BunpouPattern[];
  isExpanded: boolean;
  onToggleExpand: () => void;
  masteredSet: Set<number>;
  bookmarkedSet: Set<number>;
  practiceMode: boolean;
  highlightedNumber: number | null;
  isLight: boolean;
  onToggleMastered: (num: number) => void;
  onToggleBookmark: (num: number) => void;
}

export const GroupSection: React.FC<GroupSectionProps> = ({
  group,
  patterns,
  isExpanded,
  onToggleExpand,
  masteredSet,
  bookmarkedSet,
  practiceMode,
  highlightedNumber,
  isLight,
  onToggleMastered,
  onToggleBookmark,
}) => {
  const masteredInGroup = patterns.filter((p) => masteredSet.has(p.number)).length;

  return (
    <section
      id={`bunpou-group-${group.id}`}
      data-bunpou-group={group.id}
      className={`scroll-mt-4 md:scroll-mt-20 rounded-[20px] border overflow-hidden transition-colors ${
        isLight
          ? 'bg-[#FAFAF9] border-[#E5E5E2] shadow-[0_2px_10px_-4px_rgba(30,34,56,0.05)]'
          : 'bg-[#10131C]/70 border-white/[0.08]'
      }`}
    >
      {/* Clickable Group Header */}
      <button
        type="button"
        onClick={onToggleExpand}
        aria-expanded={isExpanded}
        className={`w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
          isLight
            ? 'bg-white hover:bg-[#FAFAF9] border-b border-[#E5E5E2]'
            : 'bg-[#141824]/90 hover:bg-white/[0.03] border-b border-white/[0.08]'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <span
            className={`w-9 h-9 rounded-xl font-extrabold font-mono-tabular text-sm flex items-center justify-center shrink-0 mt-0.5 ${
              group.id === 'STANDALONE'
                ? isLight
                  ? 'bg-[#EEF2FF] text-[#6366F1] border border-[#E0E7FF]'
                  : 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30'
                : isLight
                  ? 'bg-[#1E2238] text-white'
                  : 'dojo-btn-primary text-white'
            }`}
          >
            {group.id === 'STANDALONE' ? '★' : group.id}
          </span>
          <div className="space-y-1">
            <h2
              className={`text-base sm:text-lg font-extrabold leading-snug ${
                isLight ? 'text-[#1E2238]' : 'text-white'
              }`}
            >
              {group.title}
            </h2>
            <p className={`text-xs sm:text-sm ${isLight ? 'text-[#64748B]' : 'text-zinc-400'}`}>
              {group.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
          <span
            className={`px-3 py-1 rounded-full text-xs font-mono-tabular font-bold border ${
              isLight
                ? 'bg-[#FAFAF9] border-[#E5E5E2] text-[#1E2238]'
                : 'bg-white/[0.05] border-white/10 text-zinc-200'
            }`}
          >
            {patterns.length} Pola · {masteredInGroup}/{patterns.length} Paham
          </span>
          <span
            className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
              isLight
                ? 'bg-[#FAFAF9] border-[#E5E5E2] text-[#64748B]'
                : 'bg-white/[0.05] border-white/10 text-zinc-300'
            }`}
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </span>
        </div>
      </button>

      {/* Group Content: Cards Grid + Immediate Nuance Comparison Box */}
      {isExpanded && (
        <div className="p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5">
            {patterns.map((pattern) => (
              <BunpouCard
                key={pattern.number}
                pattern={pattern}
                isMastered={masteredSet.has(pattern.number)}
                isBookmarked={bookmarkedSet.has(pattern.number)}
                practiceMode={practiceMode}
                isHighlighted={highlightedNumber === pattern.number}
                isLight={isLight}
                onToggleMastered={onToggleMastered}
                onToggleBookmark={onToggleBookmark}
              />
            ))}
          </div>

          {group.nuance && <NuanceComparisonBox nuance={group.nuance} isLight={isLight} />}
        </div>
      )}
    </section>
  );
};
