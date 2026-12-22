import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Factory,
  Minus,
  RefreshCw,
  Target,
  TrendingDown,
  TrendingUp,
  User,
  XCircle,
} from 'lucide-react';
import { formatDateTimeIndo, formatDurationIndo } from '../lib/whatsapp';
import type {
  CommunityOverviewResponse,
  LearningTrackId,
  MemberCommunityProfile,
  TrackAttemptRecord,
} from '../types/jft';

export interface MultiTrackAnalyticsPanelProps {
  community: CommunityOverviewResponse | null;
  loading?: boolean;
  onRefresh?: () => void;
  isHost?: boolean;
  currentUsername?: string;
}

type TrackFilter = 'all' | LearningTrackId;

const TRACK_META: Record<
  LearningTrackId,
  {
    label: string;
    color: string;
    bgPill: string;
    textPill: string;
    borderPill: string;
  }
> = {
  irodori: {
    label: 'いろどり',
    color: '#EC4899',
    bgPill: 'bg-pink-50 dark:bg-pink-500/15',
    textPill: 'text-pink-700 dark:text-pink-300',
    borderPill: 'border-pink-200 dark:border-pink-400/30',
  },
  'to-junbi': {
    label: 'TO 準備',
    color: '#6366F1',
    bgPill: 'bg-indigo-50 dark:bg-indigo-500/15',
    textPill: 'text-indigo-700 dark:text-indigo-300',
    borderPill: 'border-indigo-200 dark:border-indigo-400/30',
  },
  manufacture: {
    label: 'Manufacture',
    color: '#F97316',
    bgPill: 'bg-orange-50 dark:bg-orange-500/15',
    textPill: 'text-orange-700 dark:text-orange-300',
    borderPill: 'border-orange-200 dark:border-orange-400/30',
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'UK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const MultiTrackAnalyticsPanel: React.FC<MultiTrackAnalyticsPanelProps> = ({
  community,
  loading = false,
  onRefresh,
  isHost = false,
  currentUsername,
}) => {
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('all');
  const [selectedStudent, setSelectedStudent] = useState<string>(
    isHost ? '__all__' : currentUsername || '__all__',
  );
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);

  const studentMembers = useMemo(() => {
    return (community?.members || []).filter((m) => m.role === 'student');
  }, [community]);

  // Flatten chronological attempts matching student & track filters
  const chartAttempts = useMemo(() => {
    const targetMembers: MemberCommunityProfile[] =
      selectedStudent === '__all__'
        ? studentMembers
        : studentMembers.filter((m) => m.username === selectedStudent);

    const allPoints: Array<TrackAttemptRecord & { deltaFromPrev: number | null }> = [];

    for (const m of targetMembers) {
      const memberHistory: TrackAttemptRecord[] = [
        ...(trackFilter === 'all' || trackFilter === 'irodori' ? m.tracks.irodori.history : []),
        ...(trackFilter === 'all' || trackFilter === 'to-junbi' ? m.tracks.toJunbi.history : []),
        ...(trackFilter === 'all' || trackFilter === 'manufacture'
          ? m.tracks.manufacture.history
          : []),
      ].sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime());

      // Compute per-student, per-track delta so we accurately measure rise/drop!
      const lastPctByTrack: Partial<Record<LearningTrackId, number>> = {};
      for (const rec of memberHistory) {
        const prev = lastPctByTrack[rec.track];
        const delta = typeof prev === 'number' ? rec.percentage - prev : null;
        lastPctByTrack[rec.track] = rec.percentage;
        allPoints.push({ ...rec, deltaFromPrev: delta });
      }
    }

    allPoints.sort(
      (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime(),
    );

    return allPoints.slice(-36);
  }, [studentMembers, selectedStudent, trackFilter]);

  const summary = useMemo(() => {
    if (chartAttempts.length === 0) {
      return {
        count: 0,
        avgPct: 0,
        maxPct: 0,
        minPct: 0,
        passRate: 0,
        passedCount: 0,
        trendDelta: 0,
      };
    }
    let sum = 0;
    let maxPct = 0;
    let minPct = 100;
    let passedCount = 0;
    for (const item of chartAttempts) {
      sum += item.percentage;
      if (item.percentage > maxPct) maxPct = item.percentage;
      if (item.percentage < minPct) minPct = item.percentage;
      if (item.passed) passedCount += 1;
    }
    const latest = chartAttempts[chartAttempts.length - 1];
    const prev = chartAttempts.length >= 2 ? chartAttempts[chartAttempts.length - 2] : null;
    const trendDelta =
      latest.deltaFromPrev !== null
        ? latest.deltaFromPrev
        : prev
        ? latest.percentage - prev.percentage
        : 0;

    return {
      count: chartAttempts.length,
      avgPct: Math.round(sum / chartAttempts.length),
      maxPct,
      minPct,
      passedCount,
      passRate: Math.round((passedCount / chartAttempts.length) * 100),
      trendDelta,
    };
  }, [chartAttempts]);

  // Per-track mini cards (Irodori, TO Junbi, Manufacture)
  const perTrackOverview = useMemo(() => {
    const targets =
      selectedStudent === '__all__'
        ? studentMembers
        : studentMembers.filter((m) => m.username === selectedStudent);

    const calc = (key: 'irodori' | 'toJunbi' | 'manufacture') => {
      let attempts = 0;
      let passed = 0;
      let pctSum = 0;
      let risingStudents = 0;
      let droppingStudents = 0;
      for (const m of targets) {
        const t = m.tracks[key];
        attempts += t.totalAttempts;
        passed += t.passedCount;
        pctSum += t.avgPercentage * t.totalAttempts;
        if (t.totalAttempts >= 2) {
          if (t.trendDelta > 0) risingStudents += 1;
          else if (t.trendDelta < 0) droppingStudents += 1;
        }
      }
      return {
        attempts,
        passed,
        avgPct: attempts > 0 ? Math.round(pctSum / attempts) : 0,
        risingStudents,
        droppingStudents,
      };
    };

    return {
      irodori: calc('irodori'),
      toJunbi: calc('toJunbi'),
      manufacture: calc('manufacture'),
    };
  }, [studentMembers, selectedStudent]);

  // Live feed filtered by track & student
  const filteredFeed = useMemo(() => {
    const raw = community?.recentTrackFeed || [];
    return raw
      .filter((item) => {
        if (trackFilter !== 'all' && item.track !== trackFilter) return false;
        if (selectedStudent !== '__all__' && item.username !== selectedStudent) return false;
        return true;
      })
      .slice(0, 25);
  }, [community, trackFilter, selectedStudent]);

  const activePoint =
    selectedPointIdx !== null && chartAttempts[selectedPointIdx]
      ? chartAttempts[selectedPointIdx]
      : chartAttempts.length > 0
      ? chartAttempts[chartAttempts.length - 1]
      : null;

  // SVG Chart geometry
  const svgWidth = 760;
  const svgHeight = 230;
  const padLeft = 42;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 30;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const getX = (idx: number, total: number) => {
    if (total <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (total - 1)) * plotW;
  };
  const getY = (pct: number) => {
    const clamped = Math.max(0, Math.min(100, pct));
    return padTop + plotH - (clamped / 100) * plotH;
  };

  const kkmY = getY(80);

  const lineColor =
    trackFilter === 'irodori'
      ? '#EC4899'
      : trackFilter === 'to-junbi'
      ? '#6366F1'
      : trackFilter === 'manufacture'
      ? '#F97316'
      : '#6366F1';

  const polylinePoints = chartAttempts
    .map((pt, idx) => `${getX(idx, chartAttempts.length).toFixed(1)},${getY(pt.percentage).toFixed(1)}`)
    .join(' ');

  const areaPath =
    chartAttempts.length >= 2
      ? `M ${getX(0, chartAttempts.length).toFixed(1)} ${(padTop + plotH).toFixed(1)} ` +
        chartAttempts
          .map(
            (pt, idx) =>
              `L ${getX(idx, chartAttempts.length).toFixed(1)} ${getY(pt.percentage).toFixed(1)}`,
          )
          .join(' ') +
        ` L ${getX(chartAttempts.length - 1, chartAttempts.length).toFixed(1)} ${(
          padTop + plotH
        ).toFixed(1)} Z`
      : '';

  return (
    <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-5">
      {/* Header + Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-400/30 text-indigo-700 dark:text-indigo-300 text-[11px] font-extrabold">
            <Activity className="w-3.5 h-3.5" />
            <span>STATISTIK PERKEMBANGAN NILAI</span>
          </div>
          <h2 className="text-base sm:text-xl font-extrabold text-[#1E2238] dark:text-white">
            {isHost
              ? 'Grafik Perkembangan & Penurunan Nilai Siswa (Semua Menu)'
              : 'Grafik Perkembangan Nilai Belajar Anda'}
          </h2>
          <p className="text-xs text-[#64748B] dark:text-zinc-400">
            Pantau kenaikan/penurunan persentase nilai di menu <strong>いろどり</strong>,{' '}
            <strong>TO 準備</strong>, dan <strong>Manufacture</strong> (garis batas KKM 80%).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isHost && (
            <div className="relative">
              <select
                aria-label="Pilih siswa untuk grafik perkembangan"
                value={selectedStudent}
                onChange={(e) => {
                  setSelectedStudent(e.target.value);
                  setSelectedPointIdx(null);
                }}
                className="min-h-[38px] pl-3 pr-8 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#1E2238] dark:text-white"
              >
                <option value="__all__">Semua Siswa ({studentMembers.length} Peserta)</option>
                {studentMembers.map((m) => {
                  const totalAtt =
                    m.tracks.irodori.totalAttempts +
                    m.tracks.toJunbi.totalAttempts +
                    m.tracks.manufacture.totalAttempts;
                  return (
                    <option key={m.username} value={m.username}>
                      {m.fullName} (@{m.username}) · {totalAtt} latihan
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/15"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          )}
        </div>
      </div>

      {/* Menu Track Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'Semua Menu', Icon: Activity },
            { id: 'irodori', label: 'いろどり', Icon: BookOpen },
            { id: 'to-junbi', label: 'TO 準備', Icon: Target },
            { id: 'manufacture', label: 'Manufacture', Icon: Factory },
          ] as const
        ).map((tab) => {
          const TabIcon = tab.Icon;
          const active = trackFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setTrackFilter(tab.id);
                setSelectedPointIdx(null);
              }}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 transition-all ${
                active
                  ? 'bg-[#1E2238] dark:bg-white border-transparent text-white dark:text-[#1E2238] shadow-xs'
                  : 'bg-[#F6F7F9] dark:bg-white/5 border-[#E5E7EB] dark:border-white/10 text-[#64748B] dark:text-zinc-300 hover:bg-[#EEF0F4] dark:hover:bg-white/10'
              }`}
            >
              <TabIcon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3-Menu Comparison Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(
          [
            {
              key: 'irodori' as const,
              title: 'いろどり (Irodori)',
              accent: 'border-pink-200 dark:border-pink-400/25 bg-pink-50/40 dark:bg-pink-950/15',
              textAccent: 'text-pink-700 dark:text-pink-300',
              data: perTrackOverview.irodori,
            },
            {
              key: 'toJunbi' as const,
              title: 'TO 準備 (Simulasi CBT)',
              accent: 'border-indigo-200 dark:border-indigo-400/25 bg-indigo-50/40 dark:bg-indigo-950/15',
              textAccent: 'text-indigo-700 dark:text-indigo-300',
              data: perTrackOverview.toJunbi,
            },
            {
              key: 'manufacture' as const,
              title: 'Manufacture (SSW)',
              accent: 'border-orange-200 dark:border-orange-400/25 bg-orange-50/40 dark:bg-orange-950/15',
              textAccent: 'text-orange-700 dark:text-orange-300',
              data: perTrackOverview.manufacture,
            },
          ] as const
        ).map((card) => (
          <div
            key={card.key}
            className={`rounded-2xl border p-3.5 space-y-1.5 ${card.accent}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-extrabold ${card.textAccent}`}>
                {card.title}
              </span>
              <span className="text-[11px] font-mono-tabular font-bold text-[#64748B] dark:text-zinc-400">
                {card.data.attempts} pengerjaan
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-xl font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
                {card.data.avgPct}%{' '}
                <span className="text-[11px] font-semibold text-[#64748B] dark:text-zinc-400">
                  rata-rata
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular font-bold text-emerald-600 dark:text-emerald-400">
                {card.data.passed} lulus
              </span>
            </div>
            {isHost && selectedStudent === '__all__' && (
              <div className="flex items-center gap-3 text-[11px] font-bold pt-0.5">
                <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-0.5">
                  <TrendingUp className="w-3 h-3" /> {card.data.risingStudents} siswa naik
                </span>
                <span className="text-rose-600 dark:text-rose-400 inline-flex items-center gap-0.5">
                  <TrendingDown className="w-3 h-3" /> {card.data.droppingStudents} siswa turun
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* KPI Strip for Selected Filter */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 p-3.5">
          <div className="text-[11px] font-bold text-[#64748B] dark:text-zinc-400">
            Rata-rata Nilai
          </div>
          <div className="text-xl font-extrabold font-mono-tabular text-[#1E2238] dark:text-white mt-0.5">
            {summary.avgPct}%
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-zinc-400">
            dari {summary.count} latihan ditampilkan
          </div>
        </div>

        <div className="rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 p-3.5">
          <div className="text-[11px] font-bold text-[#64748B] dark:text-zinc-400">
            Tertinggi / Terendah
          </div>
          <div className="text-xl font-extrabold font-mono-tabular text-[#1E2238] dark:text-white mt-0.5">
            <span className="text-emerald-600 dark:text-emerald-400">{summary.maxPct}%</span>
            {' / '}
            <span className="text-rose-600 dark:text-rose-400">{summary.minPct}%</span>
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-zinc-400">Rentang performa</div>
        </div>

        <div className="rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 p-3.5">
          <div className="text-[11px] font-bold text-[#64748B] dark:text-zinc-400">
            Tren Perubahan Terakhir
          </div>
          <div
            className={`text-xl font-extrabold font-mono-tabular mt-0.5 inline-flex items-center gap-1 ${
              summary.trendDelta > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : summary.trendDelta < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-[#1E2238] dark:text-white'
            }`}
          >
            {summary.trendDelta > 0 ? (
              <>
                <TrendingUp className="w-4 h-4" />
                <span>+{summary.trendDelta}%</span>
              </>
            ) : summary.trendDelta < 0 ? (
              <>
                <TrendingDown className="w-4 h-4" />
                <span>{summary.trendDelta}%</span>
              </>
            ) : (
              <>
                <Minus className="w-4 h-4" />
                <span>0%</span>
              </>
            )}
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-zinc-400">
            {summary.trendDelta > 0
              ? 'Nilai meningkat'
              : summary.trendDelta < 0
              ? 'Nilai menurun'
              : 'Stabil'}
          </div>
        </div>

        <div className="rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 p-3.5">
          <div className="text-[11px] font-bold text-[#64748B] dark:text-zinc-400">
            Tingkat Kelulusan (KKM 80%)
          </div>
          <div className="text-xl font-extrabold font-mono-tabular text-emerald-600 dark:text-emerald-400 mt-0.5">
            {summary.passRate}%
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-zinc-400">
            {summary.passedCount}/{summary.count} lulus
          </div>
        </div>
      </div>

      {/* SVG Trend Chart */}
      <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#0B0D13]/70 border border-[#E5E7EB] dark:border-white/10 p-4 space-y-3">
        {chartAttempts.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#64748B] dark:text-zinc-400">
            Belum ada riwayat pengerjaan pada filter ini. Saat siswa mengerjakan latihan di{' '}
            <strong>いろどり</strong>, <strong>TO 準備</strong>, atau <strong>Manufacture</strong>,
            grafik tren naik/turun nilai akan otomatis muncul di sini.
          </div>
        ) : (
          <>
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full min-w-[500px] h-56 select-none"
                role="img"
                aria-label="Grafik tren perkembangan nilai siswa"
              >
                <defs>
                  <linearGradient id="uchihaTrendArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={lineColor} stopOpacity="0.28" />
                    <stop offset="100%" stopColor={lineColor} stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid Lines (0, 25, 50, 80 KKM, 100) */}
                {[0, 25, 50, 100].map((val) => {
                  const y = getY(val);
                  return (
                    <g key={val}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke="currentColor"
                        className="text-slate-200 dark:text-white/10"
                        strokeWidth="1"
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 dark:fill-zinc-500 text-[10px] font-mono"
                      >
                        {val}%
                      </text>
                    </g>
                  );
                })}

                {/* KKM 80% Dashed Threshold Line */}
                <line
                  x1={padLeft}
                  y1={kkmY}
                  x2={svgWidth - padRight}
                  y2={kkmY}
                  stroke="#10B981"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                <text
                  x={padLeft - 8}
                  y={kkmY + 4}
                  textAnchor="end"
                  className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-bold font-mono"
                >
                  80%
                </text>

                {/* Area Fill */}
                {areaPath && <path d={areaPath} fill="url(#uchihaTrendArea)" />}

                {/* Connecting Polyline */}
                {chartAttempts.length >= 2 && (
                  <polyline
                    fill="none"
                    stroke={lineColor}
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polylinePoints}
                  />
                )}

                {/* Data Points */}
                {chartAttempts.map((pt, idx) => {
                  const cx = getX(idx, chartAttempts.length);
                  const cy = getY(pt.percentage);
                  const pointColor = TRACK_META[pt.track].color;
                  const isActive =
                    (selectedPointIdx !== null && selectedPointIdx === idx) ||
                    (selectedPointIdx === null && idx === chartAttempts.length - 1);

                  return (
                    <g
                      key={pt.id || `${pt.username}-${idx}`}
                      className="cursor-pointer"
                      onClick={() => setSelectedPointIdx(idx)}
                      onMouseEnter={() => setSelectedPointIdx(idx)}
                    >
                      {isActive && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r="9"
                          fill={pointColor}
                          fillOpacity="0.22"
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isActive ? '5.5' : '4'}
                        fill={pt.passed ? pointColor : '#EF4444'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={cx}
                        y={svgHeight - 8}
                        textAnchor="middle"
                        className="fill-slate-400 dark:fill-zinc-500 text-[9px] font-mono"
                      >
                        #{idx + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Active Point Inspection Card */}
            {activePoint && (
              <div className="rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${
                        TRACK_META[activePoint.track].bgPill
                      } ${TRACK_META[activePoint.track].borderPill} ${
                        TRACK_META[activePoint.track].textPill
                      }`}
                    >
                      {TRACK_META[activePoint.track].label}
                    </span>
                    <span className="text-xs font-extrabold text-[#1E2238] dark:text-white inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-[#64748B]" />
                      {activePoint.fullName} (@{activePoint.username})
                    </span>
                    <span className="text-[11px] text-[#64748B] dark:text-zinc-400">
                      · {formatDateTimeIndo(activePoint.submittedAt)}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-[#1E2238] dark:text-zinc-200 truncate">
                    {activePoint.title}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="px-3 py-1 rounded-xl bg-[#F6F7F9] dark:bg-white/10 font-mono-tabular text-xs font-extrabold text-[#1E2238] dark:text-white">
                    {activePoint.score}/{activePoint.maxScore} ({activePoint.percentage}%)
                  </span>

                  {activePoint.deltaFromPrev !== null && (
                    <span
                      className={`px-2.5 py-1 rounded-xl text-xs font-extrabold font-mono-tabular inline-flex items-center gap-1 ${
                        activePoint.deltaFromPrev > 0
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : activePoint.deltaFromPrev < 0
                          ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-zinc-300'
                      }`}
                    >
                      {activePoint.deltaFromPrev > 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : activePoint.deltaFromPrev < 0 ? (
                        <TrendingDown className="w-3.5 h-3.5" />
                      ) : null}
                      <span>
                        {activePoint.deltaFromPrev > 0
                          ? `+${activePoint.deltaFromPrev}%`
                          : `${activePoint.deltaFromPrev}%`}
                      </span>
                    </span>
                  )}

                  <span
                    className={`px-2.5 py-1 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 ${
                      activePoint.passed
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {activePoint.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    <span>{activePoint.passed ? 'Lulus' : 'Tidak Lulus'}</span>
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Live Activity Feed for Manufacture, Irodori & TO Junbi */}
      {isHost && (
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
                Pantauan Aktivitas Pengerjaan Siswa (Manufacture · いろどり · TO 準備)
              </h3>
              <p className="text-xs text-[#64748B] dark:text-zinc-400">
                Setiap siswa yang menyelesaikan soal Manufacture, Try Out, Irodori, maupun TO langsung tercatat di sini.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[11px] font-mono-tabular font-bold text-[#1E2238] dark:text-zinc-200">
              {filteredFeed.length} Aktivitas Terbaru
            </span>
          </div>

          {filteredFeed.length === 0 ? (
            <div className="p-5 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.03] border border-[#E5E7EB] dark:border-white/10 text-center text-xs text-[#64748B] dark:text-zinc-400">
              Belum ada aktivitas pengerjaan soal pada filter ini.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB] dark:divide-white/10 rounded-2xl border border-[#E5E7EB] dark:border-white/10 overflow-hidden bg-white dark:bg-[#0B0D13]/60">
              {filteredFeed.map((item) => {
                const memberObj = studentMembers.find((m) => m.username === item.username);
                const meta = TRACK_META[item.track];
                return (
                  <div
                    key={item.id}
                    className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F6F7F9]/60 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {memberObj?.avatarUrl ? (
                        <img
                          src={memberObj.avatarUrl}
                          alt={item.fullName}
                          className="w-9 h-9 rounded-full object-cover border border-[#E5E7EB] dark:border-white/15 shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-[#1E2238] dark:bg-[#6366F1] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                          {getInitials(item.fullName)}
                        </div>
                      )}

                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${meta.bgPill} ${meta.borderPill} ${meta.textPill}`}
                          >
                            {meta.label}
                          </span>
                          <span className="font-extrabold text-[#1E2238] dark:text-white">
                            {item.fullName}
                          </span>
                          <span className="font-mono-tabular text-[#64748B] dark:text-zinc-400">
                            @{item.username}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#1E2238] dark:text-zinc-200 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-zinc-400 inline-flex items-center gap-1.5">
                          <Clock className="w-3 h-3" />
                          <span>{formatDateTimeIndo(item.submittedAt)}</span>
                          {item.durationSeconds > 0 && (
                            <span>· Durasi {formatDurationIndo(item.durationSeconds)}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-3 py-1 rounded-xl bg-[#F6F7F9] dark:bg-white/10 font-mono-tabular text-xs font-extrabold text-[#1E2238] dark:text-white">
                        {item.score}/{item.maxScore} ({item.percentage}%)
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 ${
                          item.passed
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {item.passed ? (
                          <>
                            <Award className="w-3 h-3" />
                            <span>Lulus</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" />
                            <span>Tidak Lulus</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
