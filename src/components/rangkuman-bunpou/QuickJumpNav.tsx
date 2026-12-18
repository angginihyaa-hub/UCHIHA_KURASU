import React from 'react';
import type { BunpouGroupId, BunpouGroupMeta } from '../../data/rangkumanBunpouData';

interface QuickJumpNavProps {
  groups: BunpouGroupMeta[];
  activeGroupId: BunpouGroupId | null;
  onJumpToGroup: (groupId: BunpouGroupId) => void;
  isLight: boolean;
}

export const QuickJumpNav: React.FC<QuickJumpNavProps> = ({
  groups,
  activeGroupId,
  onJumpToGroup,
  isLight,
}) => {
  return (
    <div
      className={`rounded-[20px] border p-3 sm:p-3.5 transition-colors ${
        isLight
          ? 'bg-white border-[#E5E5E2] shadow-[0_2px_10px_-4px_rgba(30,34,56,0.06)]'
          : 'dojo-card'
      }`}
    >
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap">
        <span
          className={`text-[11px] font-bold uppercase tracking-wider px-2 shrink-0 font-mono-tabular ${
            isLight ? 'text-[#64748B]' : 'text-zinc-400'
          }`}
        >
          Lompat Cepat:
        </span>
        {groups.map((g) => {
          const active = activeGroupId === g.id;
          const label = g.id === 'STANDALONE' ? 'Berdiri Sendiri' : `Kelompok ${g.id}`;
          const shortChip = g.id === 'STANDALONE' ? 'Berdiri Sendiri (11)' : g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => onJumpToGroup(g.id)}
              title={g.title}
              aria-label={`Lompat ke ${label}`}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold font-mono-tabular border transition-all whitespace-nowrap shrink-0 ${
                active
                  ? isLight
                    ? 'bg-[#1E2238] border-[#1E2238] text-white'
                    : 'dojo-btn-primary border-red-500 text-white'
                  : isLight
                    ? 'bg-[#FAFAF9] hover:bg-[#EEF2FF] border-[#E5E5E2] hover:border-[#6366F1]/40 text-[#1E2238]'
                    : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.09] text-zinc-300'
              }`}
            >
              {shortChip}
            </button>
          );
        })}
      </div>
    </div>
  );
};
