import React from 'react';
import { AlertTriangle, Lightbulb, Scale } from 'lucide-react';
import type { GroupNuanceBlock } from '../../data/rangkumanBunpouData';

interface NuanceComparisonBoxProps {
  nuance: GroupNuanceBlock;
  isLight: boolean;
}

export const NuanceComparisonBox: React.FC<NuanceComparisonBoxProps> = ({ nuance, isLight }) => {
  return (
    <div
      className={`rounded-[20px] border border-l-4 p-4 sm:p-6 space-y-4 transition-colors ${
        isLight
          ? 'bg-[#FFFBEB] border-[#E5E5E2] border-l-[#F59E0B] text-[#1E2238]'
          : 'bg-gradient-to-br from-[#1C1917]/95 via-[#161822]/95 to-[#12151E]/95 border-amber-500/30 border-l-red-500 text-zinc-100'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            isLight
              ? 'bg-[#FEF3C7] text-[#F59E0B] border border-[#FDE68A]'
              : 'bg-red-500/15 border border-red-400/25 text-red-300'
          }`}
        >
          <Scale className="w-4 h-4" />
        </div>
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
            <Lightbulb className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Catatan Pembeda &amp; Nuansa</span>
          </div>
          <h4 className={`text-sm sm:text-base font-extrabold ${isLight ? 'text-[#1E2238]' : 'text-white'}`}>
            {nuance.title}
          </h4>
        </div>
      </div>

      {nuance.kind === 'table' ? (
        <>
          {/* Desktop / Tablet Clean Table */}
          <div
            className={`hidden md:block rounded-2xl border overflow-hidden ${
              isLight ? 'border-[#E5E5E2] bg-white' : 'border-white/10 bg-[#0B0D13]/75'
            }`}
          >
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr
                  className={
                    isLight
                      ? 'bg-[#FAFAF9] text-[#1E2238] border-b border-[#E5E5E2]'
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
              <tbody className={`divide-y ${isLight ? 'divide-[#E5E5E2]' : 'divide-white/[0.07]'}`}>
                {nuance.rows.map((row, idx) => (
                  <tr
                    key={idx}
                    className={isLight ? 'hover:bg-[#FAFAF9]' : 'hover:bg-white/[0.025]'}
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-4 py-3 align-top leading-relaxed ${
                          cIdx === 0
                            ? `font-bold font-jp whitespace-nowrap ${
                                isLight ? 'text-[#FF4F38]' : 'text-red-300'
                              }`
                            : isLight
                              ? 'text-[#334155]'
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
                className={`rounded-2xl border p-3.5 space-y-2 ${
                  isLight ? 'bg-white border-[#E5E5E2]' : 'bg-[#0B0D13]/80 border-white/10'
                }`}
              >
                <div className={`text-sm font-extrabold font-jp ${isLight ? 'text-[#FF4F38]' : 'text-red-300'}`}>
                  {row[0]}
                </div>
                <div className="space-y-1.5 text-xs">
                  {row.slice(1).map((val, cIdx) => (
                    <div key={cIdx} className="space-y-0.5">
                      <span
                        className={`font-semibold uppercase tracking-wide text-[10px] ${
                          isLight ? 'text-[#64748B]' : 'text-zinc-400'
                        }`}
                      >
                        {nuance.headers[cIdx + 1]}:
                      </span>
                      <p className={`leading-relaxed ${isLight ? 'text-[#1E2238]' : 'text-zinc-200'}`}>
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
            <p className={`text-xs sm:text-sm leading-relaxed ${isLight ? 'text-[#334155]' : 'text-zinc-300'}`}>
              {nuance.intro}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {nuance.points.map((pt, idx) => (
              <div
                key={idx}
                className={`rounded-2xl border p-3.5 space-y-1.5 ${
                  pt.isWarning
                    ? isLight
                      ? 'bg-[#FEF2F2] border-[#FECACA] md:col-span-2'
                      : 'bg-red-950/35 border-red-500/45 md:col-span-2'
                    : isLight
                      ? 'bg-white border-[#E5E5E2]'
                      : 'bg-[#0B0D13]/75 border-white/10'
                }`}
              >
                <div className="flex items-center gap-2">
                  {pt.isWarning && (
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 ${isLight ? 'text-[#FF4F38]' : 'text-amber-300'}`}
                    />
                  )}
                  <span
                    className={`text-xs sm:text-sm font-extrabold font-jp ${
                      pt.isWarning
                        ? isLight
                          ? 'text-[#DC2626]'
                          : 'text-amber-200'
                        : isLight
                          ? 'text-[#1E2238]'
                          : 'text-red-300'
                    }`}
                  >
                    {pt.label}
                  </span>
                </div>
                <p
                  className={`text-xs sm:text-sm leading-relaxed ${
                    isLight ? 'text-[#334155]' : 'text-zinc-300'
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
