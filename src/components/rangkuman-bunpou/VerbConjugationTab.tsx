import React from 'react';
import { ArrowUpRight, Table2 } from 'lucide-react';
import { VERB_CONJUGATION_ROWS } from '../../data/rangkumanBunpouData';

interface VerbConjugationTabProps {
  onJumpToPattern: (patternNumber: number) => void;
  isLight: boolean;
}

export const VerbConjugationTab: React.FC<VerbConjugationTabProps> = ({
  onJumpToPattern,
  isLight,
}) => {
  return (
    <section
      className={`rounded-3xl border p-5 sm:p-6 space-y-5 animate-fade-up transition-colors ${
        isLight ? 'bg-white border-zinc-200 text-zinc-900 shadow-sm' : 'dojo-card text-zinc-100'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isLight
                ? 'bg-red-100 text-red-700'
                : 'bg-red-500/15 border border-red-400/25 text-red-300'
            }`}
          >
            <Table2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className={`text-lg font-extrabold ${isLight ? 'text-zinc-950' : 'text-white'}`}>
              Referensi Perubahan Kata Kerja (Kelompok 1, 2, 3)
            </h2>
            <p className={`text-xs sm:text-sm mt-0.5 ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
              Klik nomor pola bunpou pada kolom paling kanan untuk langsung melompat ke materi pola kalimatnya.
            </p>
          </div>
        </div>
      </div>

      {/* Desktop / Tablet Table */}
      <div
        className={`hidden lg:block rounded-2xl border overflow-hidden ${
          isLight ? 'border-zinc-200 bg-white' : 'border-white/10 bg-[#0B0D13]/85'
        }`}
      >
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr
              className={
                isLight
                  ? 'bg-zinc-100 text-zinc-800 border-b border-zinc-200'
                  : 'bg-white/[0.05] text-zinc-200 border-b border-white/10'
              }
            >
              <th className="px-4 py-3.5 font-bold">Nama Bentuk</th>
              <th className="px-4 py-3.5 font-bold">Kelompok 1</th>
              <th className="px-4 py-3.5 font-bold">Kelompok 2</th>
              <th className="px-4 py-3.5 font-bold">Kelompok 3</th>
              <th className="px-4 py-3.5 font-bold">Dipakai di No.</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${isLight ? 'divide-zinc-200' : 'divide-white/[0.07]'}`}>
            {VERB_CONJUGATION_ROWS.map((row) => (
              <tr
                key={row.formName}
                className={isLight ? 'hover:bg-zinc-50' : 'hover:bg-white/[0.025]'}
              >
                <td
                  className={`px-4 py-3.5 font-bold align-top ${
                    isLight ? 'text-zinc-950' : 'text-white'
                  }`}
                >
                  {row.formName}
                </td>
                <td className="px-4 py-3.5 font-jp align-top">{row.group1}</td>
                <td className="px-4 py-3.5 font-jp align-top">{row.group2}</td>
                <td className="px-4 py-3.5 font-jp align-top">{row.group3}</td>
                <td className="px-4 py-3.5 align-top">
                  <div className="space-y-1.5">
                    <div
                      className={`text-[11px] font-mono-tabular ${
                        isLight ? 'text-zinc-500' : 'text-zinc-400'
                      }`}
                    >
                      {row.usedInDisplay}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {row.usedInNumbers.map((num) => {
                        const code = String(num).padStart(2, '0');
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() => onJumpToPattern(num)}
                            className={`min-h-[28px] px-2 py-0.5 rounded-lg border text-xs font-mono-tabular font-bold inline-flex items-center gap-0.5 transition-all ${
                              isLight
                                ? 'bg-red-50 hover:bg-red-600 border-red-200 text-red-700 hover:text-white'
                                : 'bg-red-500/15 hover:bg-red-600 border-red-400/35 text-red-300 hover:text-white'
                            }`}
                          >
                            <span>#{code}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile / Narrow Viewport Stacked Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 lg:hidden">
        {VERB_CONJUGATION_ROWS.map((row) => (
          <div
            key={row.formName}
            className={`rounded-2xl border p-4 space-y-3 ${
              isLight ? 'bg-zinc-50 border-zinc-200' : 'dojo-subcard'
            }`}
          >
            <h3 className={`text-sm font-extrabold ${isLight ? 'text-zinc-950' : 'text-white'}`}>
              {row.formName}
            </h3>

            <div className="space-y-1.5 text-xs sm:text-sm font-jp">
              <div>
                <span className={isLight ? 'text-zinc-500 font-sans font-semibold' : 'text-zinc-400 font-sans font-semibold'}>
                  Kelompok 1:{' '}
                </span>
                <span>{row.group1}</span>
              </div>
              <div>
                <span className={isLight ? 'text-zinc-500 font-sans font-semibold' : 'text-zinc-400 font-sans font-semibold'}>
                  Kelompok 2:{' '}
                </span>
                <span>{row.group2}</span>
              </div>
              <div>
                <span className={isLight ? 'text-zinc-500 font-sans font-semibold' : 'text-zinc-400 font-sans font-semibold'}>
                  Kelompok 3:{' '}
                </span>
                <span>{row.group3}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className={`text-[11px] font-semibold ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Dipakai di ({row.usedInDisplay}):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {row.usedInNumbers.map((num) => {
                  const code = String(num).padStart(2, '0');
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => onJumpToPattern(num)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-mono-tabular font-bold inline-flex items-center gap-1 transition-all ${
                        isLight
                          ? 'bg-red-50 hover:bg-red-600 border-red-200 text-red-700 hover:text-white'
                          : 'bg-red-500/15 hover:bg-red-600 border-red-400/35 text-red-300 hover:text-white'
                      }`}
                    >
                      <span>#{code}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
