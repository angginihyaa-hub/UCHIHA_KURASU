import React from 'react';
import { AlertTriangle, Scale, Sparkles } from 'lucide-react';
import type { GroupNuanceBlock } from '../../data/rangkumanBunpouData';

interface NuanceComparisonBoxProps {
  nuance: GroupNuanceBlock;
  isLight: boolean;
}

export const NuanceComparisonBox: React.FC<NuanceComparisonBoxProps> = ({ nuance, isLight }) => {
  return (
    <div
      className={`rounded-2xl border border-l-4 p-4 sm:p-6 space-y-4 transition-colors ${
        isLight
          ? 'bg-amber-50/75 border-amber-200 border-l-red-600 text-zinc-900'
          : 'bg-gradient-to-br from-[#1C1917]/95 via-[#161822]/95 to-[#12151E]/95 border-amber-500/30 border-l-red-500 text-zinc-100'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            isLight
              ? 'bg-red-100 text-red-700'
              : 'bg-red-500/15 border border-red-400/25 text-red-300'
          }`}
        >
          <Scale className="w-4 h-4" />
        </div>
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-500">
            <Sparkles className="w-3 h-3" />
            <span>Catatan Pembeda Penting</span>
          </div>
          <h4 className={`text-sm sm:text-base font-extrabold ${isLight ? 'text-zinc-950' : 'text-white'}`}>
            {nuance.title}
          </h4>
        </div>
      </div>

      {nuance.kind === 'table' ? (
        <>
          {/* Desktop / Tablet Clean Table */}
          <div
            className={`hidden md:block rounded-xl border overflow-hidden ${
              isLight ? 'border-amber-200 bg-white' : 'border-white/10 bg-[#0B0D13]/75'
            }`}
          >
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr
                  className={
                    isLight
                      ? 'bg-amber-100/70 text-zinc-800 border-b border-amber-200'
                      : 'bg-white/[0.05] text-amber-200 border-b border-white/10'
                  }
                >
                  {nuance.headers.map((h) => (
                    <th key={h} className="px-4 py-3 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? 'divide-amber-100' : 'divide-white/[0.07]'}`}>
                {nuance.rows.map((row, idx) => (
                  <tr
                    key={idx}
                    className={isLight ? 'hover:bg-amber-50/40' : 'hover:bg-white/[0.025]'}
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-4 py-3 align-top leading-relaxed ${
                          cIdx === 0
                            ? `font-bold font-jp whitespace-nowrap ${
                                isLight ? 'text-red-700' : 'text-red-300'
                              }`
                            : isLight
                              ? 'text-zinc-700'
                              : 'text-zinc-300'
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards (never horizontally clipped) */}
          <div className="grid grid-cols-1 gap-2.5 md:hidden">
            {nuance.rows.map((row, idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-3.5 space-y-2 ${
                  isLight ? 'bg-white border-amber-200' : 'bg-[#0B0D13]/80 border-white/10'
                }`}
              >
                <div className={`text-sm font-extrabold font-jp ${isLight ? 'text-red-700' : 'text-red-300'}`}>
                  {row[0]}
                </div>
                <div className="space-y-1.5 text-xs">
                  {row.slice(1).map((val, cIdx) => (
                    <div key={cIdx} className="space-y-0.5">
                      <span
                        className={`font-semibold uppercase tracking-wide text-[10px] ${
                          isLight ? 'text-zinc-500' : 'text-zinc-400'
                        }`}
                      >
                        {nuance.headers[cIdx + 1]}:
                      </span>
                      <p className={`leading-relaxed ${isLight ? 'text-zinc-800' : 'text-zinc-200'}`}>
                        {val}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {nuance.intro && (
            <p className={`text-xs sm:text-sm leading-relaxed ${isLight ? 'text-zinc-700' : 'text-zinc-300'}`}>
              {nuance.intro}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {nuance.points.map((pt, idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-3.5 space-y-1.5 ${
                  pt.isWarning
                    ? isLight
                      ? 'bg-red-50 border-red-300 md:col-span-2'
                      : 'bg-red-950/35 border-red-500/45 md:col-span-2'
                    : isLight
                      ? 'bg-white border-amber-200'
                      : 'bg-[#0B0D13]/75 border-white/10'
                }`}
              >
                <div className="flex items-center gap-2">
                  {pt.isWarning && (
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 ${isLight ? 'text-red-600' : 'text-amber-300'}`}
                    />
                  )}
                  <span
                    className={`text-xs sm:text-sm font-extrabold font-jp ${
                      pt.isWarning
                        ? isLight
                          ? 'text-red-800'
                          : 'text-amber-200'
                        : isLight
                          ? 'text-red-700'
                          : 'text-red-300'
                    }`}
                  >
                    {pt.label}
                  </span>
                </div>
                <p
                  className={`text-xs sm:text-sm leading-relaxed ${
                    isLight ? 'text-zinc-700' : 'text-zinc-300'
                  }`}
                >
                  {pt.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
