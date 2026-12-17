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
      className={`rounded-2xl border p-2.5 sm:p-3 transition-colors ${
        isLight ? 'bg-white border-zinc-200 shadow-xs' : 'dojo-card'
      }`}
    >
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap">
        <span
          className={`text-[11px] font-bold uppercase tracking-wider px-2 shrink-0 ${
            isLight ? 'text-zinc-500' : 'text-zinc-400'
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
              className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 ${
                active
                  ? 'dojo-btn-primary border-red-500 text-white'
                  : isLight
                    ? 'bg-zinc-50 hover:bg-red-50 border-zinc-200 hover:border-red-300 text-zinc-700'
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
