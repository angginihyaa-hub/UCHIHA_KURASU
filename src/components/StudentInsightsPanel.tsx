import React from 'react';
import { Lightbulb, TrendingUp } from 'lucide-react';
import type { ExamAttempt, StudentGamificationData } from '../types/jft';
import { useAppTheme } from '../utils/theme';

interface StudentInsightsPanelProps {
  attempts: ExamAttempt[];
  gamification: StudentGamificationData;
}

export const StudentInsightsPanel: React.FC<StudentInsightsPanelProps> = ({
  attempts,
  gamification,
}) => {
  const { isDark } = useAppTheme();
  // Take up to 12 latest attempts in chronological order for trend chart
  const chartAttempts = [...attempts].slice(0, 12).reverse();
  const radarItems = gamification.sectionRadar;

  // SVG Trend chart dimensions
  const chartW = 540;
  const chartH = 190;
  const padL = 36;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const yForScore = (score: number) => {
    const clamped = Math.max(0, Math.min(250, score));
    return padT + innerH - (clamped / 250) * innerH;
  };

  const points = chartAttempts.map((a, idx) => {
    const x =
      chartAttempts.length <= 1
        ? padL + innerW / 2
        : padL + (idx / (chartAttempts.length - 1)) * innerW;
    return { x, y: yForScore(a.score), attempt: a };
  });

  const polylineStr = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPolygonStr =
    points.length > 1
      ? `${points[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} ${polylineStr} ${points[points.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)}`
      : '';
  const passY = yForScore(220);

  // SVG 4-axis diamond radar coordinates
  const cx = 115;
  const cy = 115;
  const maxR = 78;
  const radarAxes = [
    { angle: -Math.PI / 2, item: radarItems[0] }, // Top: Moji Goi
    { angle: 0, item: radarItems[1] }, // Right: Kaiwa
    { angle: Math.PI / 2, item: radarItems[2] }, // Bottom: Chokai
    { angle: Math.PI, item: radarItems[3] }, // Left: Dokkai
  ];

  const radarPolygon = radarAxes
    .map(({ angle, item }) => {
      const ratio = item ? Math.max(0.08, item.accuracyPercent / 100) : 0.08;
      const r = ratio * maxR;
      return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
    })
    .join(' ');

  return (
    <section className="bento-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#FFF1F2] dark:bg-red-500/15 border border-[#FFE4E6] dark:border-red-400/25 text-[#FF4F38] dark:text-red-400 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">Grafik Perkembangan &amp; Radar Kelemahan</h2>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#F5F5F4] dark:bg-white/[0.04] border border-[#E5E5E2] dark:border-white/[0.08] text-xs text-[#64748B] dark:text-zinc-300">
          Target Lulus JFT-Basic: <strong className="text-[#10B981]">220 / 250</strong>
        </span>
      </div>

      {/* Personalized recommendation */}
      <div className="rounded-2xl bg-[#FFFBEB] dark:bg-amber-500/10 border border-[#FDE68A] dark:border-amber-500/30 p-4 flex items-start gap-3 text-xs sm:text-sm text-[#92400E] dark:text-amber-100">
        <Lightbulb className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
        <p className="leading-relaxed">{gamification.recommendationText}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Score Progression Line Chart */}
        <div className="lg:col-span-7 rounded-2xl bg-[#FAFAF9] dark:bg-[#0B0D13]/75 border border-[#E5E5E2] dark:border-white/10 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-zinc-400">
            <span className="font-semibold text-[#1E2238] dark:text-zinc-200">
              Tren Nilai ({chartAttempts.length} Percobaan Terakhir)
            </span>
            <span className="text-[#10B981] font-mono-tabular">Garis putus = 220 (Lulus)</span>
          </div>

          {chartAttempts.length === 0 ? (
            <div className="h-[190px] flex items-center justify-center text-xs text-[#64748B] dark:text-zinc-500">
              Belum ada nilai selesai untuk ditampilkan di grafik.
            </div>
          ) : (
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto overflow-visible">
              <defs>
                <linearGradient id="score-area-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF4F38" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#FF4F38" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {[0, 125, 250].map((val) => {
                const y = yForScore(val);
                return (
                  <g key={val}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke={isDark ? 'rgba(255,255,255,0.08)' : '#E5E5E2'}
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 6}
                      y={y + 4}
                      textAnchor="end"
                      fill={isDark ? '#71717A' : '#64748B'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Passing threshold line */}
              <line
                x1={padL}
                y1={passY}
                x2={chartW - padR}
                y2={passY}
                stroke="#10B981"
                strokeWidth="1.5"
                strokeDasharray="5 4"
                opacity="0.7"
              />
              <text
                x={chartW - padR}
                y={passY - 5}
                textAnchor="end"
                fill={isDark ? '#34D399' : '#059669'}
                fontSize="10"
                fontFamily="monospace"
              >
                220
              </text>

              {points.length > 1 && (
                <>
                  <polygon fill="url(#score-area-grad)" points={areaPolygonStr} />
                  <polyline
                    fill="none"
                    stroke="#FF4F38"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={polylineStr}
                  />
                </>
              )}

              {points.map((p) => (
                <g key={p.attempt.id}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="5"
                    fill={p.attempt.passed ? '#10B981' : '#FF4F38'}
                    stroke={isDark ? '#141519' : '#FFFFFF'}
                    strokeWidth="2"
                  />
                  <text
                    x={p.x}
                    y={p.y - 9}
                    textAnchor="middle"
                    fill={isDark ? '#E4E4E7' : '#1E2238'}
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    {p.attempt.score}
                  </text>
                  <text
                    x={p.x}
                    y={chartH - 8}
                    textAnchor="middle"
                    fill={isDark ? '#71717A' : '#64748B'}
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    S{p.attempt.stepNumber}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>

        {/* Right: 4-Section Diamond Radar & Accuracy Bars */}
        <div className="lg:col-span-5 rounded-2xl bg-[#FAFAF9] dark:bg-[#0B0D13]/75 border border-[#E5E5E2] dark:border-white/10 p-4 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
          <svg viewBox="0 0 230 230" className="w-44 h-44 shrink-0">
            {[0.25, 0.5, 0.75, 1].map((scale) => {
              const r = maxR * scale;
              const ringPts = radarAxes
                .map(
                  ({ angle }) =>
                    `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`,
                )
                .join(' ');
              return (
                <polygon
                  key={scale}
                  points={ringPts}
                  fill="none"
                  stroke={isDark ? 'rgba(255,255,255,0.1)' : '#D4D4CE'}
                  strokeWidth="1"
                />
              );
            })}

            {radarAxes.map(({ angle, item }, i) => {
              const ex = cx + Math.cos(angle) * maxR;
              const ey = cy + Math.sin(angle) * maxR;
              const lx = cx + Math.cos(angle) * (maxR + 20);
              const ly = cy + Math.sin(angle) * (maxR + 18);
              return (
                <g key={item?.section || i}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={ex}
                    y2={ey}
                    stroke={isDark ? 'rgba(255,255,255,0.12)' : '#D4D4CE'}
                    strokeWidth="1"
                  />
                  <text
                    x={lx}
                    y={ly + 4}
                    textAnchor="middle"
                    fill={isDark ? '#D4D4D8' : '#1E2238'}
                    fontSize="10"
                    fontWeight="bold"
                  >
                    {item ? item.shortLabel : ''}
                  </text>
                </g>
              );
            })}

            <polygon
              points={radarPolygon}
              fill="rgba(99, 102, 241, 0.24)"
              stroke="#6366F1"
              strokeWidth="2"
            />
          </svg>

          <div className="flex-1 w-full space-y-2.5">
            {radarItems.map((item) => (
              <div key={item.section} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#1E2238] dark:text-zinc-200 font-semibold">{item.shortLabel}</span>
                  <span className="font-mono-tabular text-[#64748B] dark:text-zinc-300">
                    {item.totalCount > 0 ? `${item.accuracyPercent}% (${item.correctCount}/${item.totalCount})` : '—'}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#E5E5E2] dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      item.accuracyPercent >= 85
                        ? 'bg-[#10B981]'
                        : item.accuracyPercent >= 70
                          ? 'bg-[#F59E0B]'
                          : 'bg-[#FF4F38]'
                    }`}
                    style={{ width: `${item.totalCount > 0 ? item.accuracyPercent : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
