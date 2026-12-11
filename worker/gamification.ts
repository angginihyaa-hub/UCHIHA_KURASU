import {
  SECTION_LABELS,
  type ExamAttempt,
  type JftSection,
  type LeaderboardEntry,
  type SectionRadarItem,
  type StepLeaderboardEntry,
  type StudentBadge,
  type StudentGamificationData,
} from '../src/types/jft';
import { VALID_SECTIONS } from './exam';

export const ATTEMPT_SUMMARY_COLUMNS =
  'id, username, full_name, step_number, step_title, started_at, submitted_at, duration_seconds_used, auto_submitted, score, max_score, passing_score, passed, correct_count, total_questions, section_breakdown';

export interface ClassStudentRow {
  username: string;
  full_name: string;
  needs_setup: boolean;
  unlocked_step: number;
}

export interface ClassAttemptSummaryRow {
  id: string;
  username: string;
  full_name: string;
  step_number: number;
  score: number;
  max_score: number;
  passed: boolean;
  duration_seconds_used: number;
  submitted_at: string;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function toWibDayKey(isoDate: string): string | null {
  const ms = new Date(isoDate).getTime();
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

function dayDiffFromKeys(newerKey: string, olderKey: string): number {
  const t1 = Date.parse(`${newerKey}T00:00:00Z`);
  const t2 = Date.parse(`${olderKey}T00:00:00Z`);
  return Math.round((t1 - t2) / 86_400_000);
}

function computeStreaks(attempts: ExamAttempt[]): {
  currentStreakDays: number;
  bestStreakDays: number;
  activeToday: boolean;
} {
  const uniqueDays = Array.from(
    new Set(
      attempts
        .map((a) => toWibDayKey(a.submittedAt))
        .filter((d): d is string => Boolean(d)),
    ),
  ).sort((a, b) => b.localeCompare(a));

  if (uniqueDays.length === 0) {
    return { currentStreakDays: 0, bestStreakDays: 0, activeToday: false };
  }

  const todayKey = new Date(Date.now() + WIB_OFFSET_MS).toISOString().slice(0, 10);
  const activeToday = uniqueDays[0] === todayKey;
  const daysSinceLatest = dayDiffFromKeys(todayKey, uniqueDays[0]);

  // Compute all consecutive runs (uniqueDays sorted descending)
  let bestStreak = 1;
  let run = 1;
  let currentStreak = daysSinceLatest <= 1 ? 1 : 0;
  let countingCurrent = daysSinceLatest <= 1;

  for (let i = 1; i < uniqueDays.length; i += 1) {
    const gap = dayDiffFromKeys(uniqueDays[i - 1], uniqueDays[i]);
    if (gap === 1) {
      run += 1;
      if (run > bestStreak) bestStreak = run;
      if (countingCurrent) currentStreak = run;
    } else {
      countingCurrent = false;
      run = 1;
    }
  }

  return {
    currentStreakDays: currentStreak,
    bestStreakDays: bestStreak,
    activeToday,
  };
}

function computeSectionRadar(attempts: ExamAttempt[]): {
  sectionRadar: SectionRadarItem[];
  strongestSection: SectionRadarItem | null;
  weakestSection: SectionRadarItem | null;
  recommendationText: string;
} {
  const sums: Record<JftSection, { correct: number; total: number }> = {
    MOJI_GOI: { correct: 0, total: 0 },
    KAIWA_HYOGEN: { correct: 0, total: 0 },
    CHOKAI: { correct: 0, total: 0 },
    DOKKAI: { correct: 0, total: 0 },
  };

  for (const a of attempts) {
    for (const b of a.sectionBreakdown || []) {
      if (sums[b.section]) {
        sums[b.section].correct += b.correct || 0;
        sums[b.section].total += b.total || 0;
      }
    }
  }

  const sectionRadar: SectionRadarItem[] = VALID_SECTIONS.map((sec) => {
    const label = SECTION_LABELS[sec];
    const { correct, total } = sums[sec];
    const accuracyPercent = total > 0 ? Math.round((correct / total) * 100) : 0;
    return {
      section: sec,
      labelId: label.id,
      labelJp: label.jp,
      shortLabel: label.short,
      correctCount: correct,
      totalCount: total,
      accuracyPercent,
    };
  });

  const populated = sectionRadar.filter((s) => s.totalCount > 0);
  if (populated.length === 0) {
    return {
      sectionRadar,
      strongestSection: null,
      weakestSection: null,
      recommendationText:
        'Kerjakan minimal 1 paket simulasi untuk melihat analisis kekuatan & kelemahan tiap bagian JFT-Basic Anda.',
    };
  }

  const sorted = [...populated].sort((a, b) => b.accuracyPercent - a.accuracyPercent);
  const strongestSection = sorted[0];
  const weakestSection = sorted[sorted.length - 1];

  let recommendationText = '';
  if (weakestSection.section === strongestSection.section) {
    recommendationText = `Performa ${strongestSection.shortLabel} Anda ${strongestSection.accuracyPercent}%. Selesaikan lebih banyak paket untuk pemetaan lebih detail.`;
  } else if (weakestSection.accuracyPercent >= 88) {
    recommendationText = `Keunggulan merata! ${strongestSection.shortLabel} (${strongestSection.accuracyPercent}%) paling menonjol dan ${weakestSection.shortLabel} (${weakestSection.accuracyPercent}%) sudah di standar lulus.`;
  } else {
    recommendationText = `Nilai ${strongestSection.shortLabel} Anda paling kuat (${strongestSection.accuracyPercent}%). Fokus latih ${weakestSection.shortLabel} (${weakestSection.accuracyPercent}%) lewat mode Latihan Soal Salah agar skor konsisten ≥ 220.`;
  }

  return { sectionRadar, strongestSection, weakestSection, recommendationText };
}

function buildBadges(
  attempts: ExamAttempt[],
  unlockedStep: number,
  bestStreakDays: number,
): StudentBadge[] {
  const passedAttempts = attempts.filter((a) => a.passed);
  const passedStepSet = new Set(passedAttempts.map((a) => a.stepNumber));

  // Check if any step was passed on first attempt (earliest attempt for that stepNumber passed)
  const earliestByStep = new Map<number, ExamAttempt>();
  for (let i = attempts.length - 1; i >= 0; i -= 1) {
    const a = attempts[i];
    if (!earliestByStep.has(a.stepNumber)) earliestByStep.set(a.stepNumber, a);
  }
  const firstTryPass = Array.from(earliestByStep.values()).find((a) => a.passed);

  const bestScoreAttempt = attempts.reduce<ExamAttempt | null>(
    (best, a) => (!best || a.score > best.score ? a : best),
    null,
  );
  const speedRunnerAttempt = passedAttempts.find((a) => a.durationSecondsUsed <= 25 * 60);

  const hasSectionThreshold = (sec: JftSection, minRatio: number): ExamAttempt | undefined =>
    attempts.find((a) =>
      (a.sectionBreakdown || []).some(
        (b) => b.section === sec && b.total > 0 && b.correct / b.total >= minRatio,
      ),
    );

  const mojiPerfect = hasSectionThreshold('MOJI_GOI', 1);
  const kaiwaPerfect = hasSectionThreshold('KAIWA_HYOGEN', 1);
  const chokaiMaster = hasSectionThreshold('CHOKAI', 0.9);
  const dokkaiPerfect = hasSectionThreshold('DOKKAI', 1);

  return [
    {
      id: 'first-pass',
      title: 'Pembuka Jalan',
      description: 'Lulus minimal 1 paket Step simulasi (≥ 220)',
      icon: 'award',
      tier: 'bronze',
      earned: passedAttempts.length > 0,
      earnedDetail: passedAttempts.length > 0 ? `${passedStepSet.size} Step lulus` : undefined,
    },
    {
      id: 'one-shot',
      title: 'Lulus Sekali Coba',
      description: 'Lulus sebuah Step pada percobaan pertama',
      icon: 'zap',
      tier: 'silver',
      earned: Boolean(firstTryPass),
      earnedDetail: firstTryPass ? `Step ${firstTryPass.stepNumber} (${firstTryPass.score}/250)` : undefined,
    },
    {
      id: 'streak-3',
      title: 'Konsisten 3 Hari',
      description: 'Latihan 3 hari berturut-turut',
      icon: 'flame',
      tier: 'silver',
      earned: bestStreakDays >= 3,
      earnedDetail: `Rekor ${bestStreakDays} hari`,
    },
    {
      id: 'gold-235',
      title: 'Skor Emas ≥ 235',
      description: 'Meraih skor minimal 235/250 pada simulasi',
      icon: 'star',
      tier: 'gold',
      earned: Boolean(bestScoreAttempt && bestScoreAttempt.score >= 235),
      earnedDetail: bestScoreAttempt ? `Tertinggi ${bestScoreAttempt.score}/250` : undefined,
    },
    {
      id: 'moji-100',
      title: 'Sempurna Moji Goi',
      description: 'Jawab benar 100% bagian Kosakata & Kanji dalam 1 Step',
      icon: 'book',
      tier: 'gold',
      earned: Boolean(mojiPerfect),
      earnedDetail: mojiPerfect ? `Tercapai di Step ${mojiPerfect.stepNumber}` : undefined,
    },
    {
      id: 'kaiwa-100',
      title: 'Master Kaiwa',
      description: 'Jawab benar 100% bagian Percakapan & Ekspresi dalam 1 Step',
      icon: 'message',
      tier: 'gold',
      earned: Boolean(kaiwaPerfect),
      earnedDetail: kaiwaPerfect ? `Tercapai di Step ${kaiwaPerfect.stepNumber}` : undefined,
    },
    {
      id: 'chokai-90',
      title: 'Telinga Tajam Chōkai',
      description: 'Akurasi ≥ 90% bagian Mendengarkan dalam 1 Step',
      icon: 'headphones',
      tier: 'gold',
      earned: Boolean(chokaiMaster),
      earnedDetail: chokaiMaster ? `Tercapai di Step ${chokaiMaster.stepNumber}` : undefined,
    },
    {
      id: 'dokkai-100',
      title: 'Pembaca Andal Dokkai',
      description: 'Jawab benar 100% bagian Pemahaman Bacaan dalam 1 Step',
      icon: 'file',
      tier: 'gold',
      earned: Boolean(dokkaiPerfect),
      earnedDetail: dokkaiPerfect ? `Tercapai di Step ${dokkaiPerfect.stepNumber}` : undefined,
    },
    {
      id: 'speed-runner',
      title: 'Speed Runner',
      description: 'Lulus sebuah Step dalam waktu ≤ 25 menit',
      icon: 'zap',
      tier: 'silver',
      earned: Boolean(speedRunnerAttempt),
      earnedDetail: speedRunnerAttempt
        ? `Step ${speedRunnerAttempt.stepNumber} (${Math.ceil(speedRunnerAttempt.durationSecondsUsed / 60)}m)`
        : undefined,
    },
    {
      id: 'step-10-plus',
      title: 'Pejuang Lanjutan',
      description: 'Membuka atau lulus hingga Step 10 atau lebih tinggi',
      icon: 'crown',
      tier: 'gold',
      earned: unlockedStep >= 10 || Array.from(passedStepSet).some((s) => s >= 10),
      earnedDetail: `Akses Step ${unlockedStep}`,
    },
  ];
}

export function computeStudentGamification(
  currentUsername: string,
  unlockedStep: number,
  userAttempts: ExamAttempt[],
  classStudents: ClassStudentRow[],
  classAttempts: ClassAttemptSummaryRow[],
): StudentGamificationData {
  const streaks = computeStreaks(userAttempts);
  const radar = computeSectionRadar(userAttempts);
  const badges = buildBadges(userAttempts, unlockedStep, streaks.bestStreakDays);

  // Aggregate per-student stats across active class members
  const statsByUser = new Map<
    string,
    { passedSteps: Set<number>; bestScore: number; scoreSum: number; count: number }
  >();
  // Best score per (stepNumber, username) for step leaderboards
  const bestByStepAndUser = new Map<number, Map<string, ClassAttemptSummaryRow>>();

  for (const row of classAttempts) {
    let st = statsByUser.get(row.username);
    if (!st) {
      st = { passedSteps: new Set(), bestScore: 0, scoreSum: 0, count: 0 };
      statsByUser.set(row.username, st);
    }
    if (row.passed) st.passedSteps.add(row.step_number);
    if (row.score > st.bestScore) st.bestScore = row.score;
    st.scoreSum += row.score;
    st.count += 1;

    let stepMap = bestByStepAndUser.get(row.step_number);
    if (!stepMap) {
      stepMap = new Map();
      bestByStepAndUser.set(row.step_number, stepMap);
    }
    const existing = stepMap.get(row.username);
    if (
      !existing ||
      row.score > existing.score ||
      (row.score === existing.score && row.duration_seconds_used < existing.duration_seconds_used)
    ) {
      stepMap.set(row.username, row);
    }
  }

  const activeMembers = classStudents.filter((s) => !s.needs_setup);
  const rankedAll: LeaderboardEntry[] = activeMembers
    .map((s) => {
      const st = statsByUser.get(s.username);
      const avg = st && st.count > 0 ? Math.round(st.scoreSum / st.count) : 0;
      return {
        rank: 0,
        username: s.username,
        fullName: s.full_name,
        unlockedStep: s.unlocked_step,
        passedStepsCount: st ? st.passedSteps.size : 0,
        bestScoreOverall: st ? st.bestScore : 0,
        averageScore: avg,
        totalAttempts: st ? st.count : 0,
        isCurrentUser: s.username === currentUsername,
      };
    })
    .sort((a, b) => {
      if (b.unlockedStep !== a.unlockedStep) return b.unlockedStep - a.unlockedStep;
      if (b.passedStepsCount !== a.passedStepsCount) return b.passedStepsCount - a.passedStepsCount;
      if (b.averageScore !== a.averageScore) return b.averageScore - a.averageScore;
      if (b.bestScoreOverall !== a.bestScoreOverall) return b.bestScoreOverall - a.bestScoreOverall;
      return a.fullName.localeCompare(b.fullName, 'id');
    })
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  const currentRankEntry = rankedAll.find((e) => e.isCurrentUser) || null;
  const topClass = rankedAll.slice(0, 10);
  if (currentRankEntry && currentRankEntry.rank > 10) {
    topClass.push(currentRankEntry);
  }

  const stepLeaderboards: Record<number, StepLeaderboardEntry[]> = {};
  for (const [stepNum, userMap] of bestByStepAndUser.entries()) {
    const rankedStep = Array.from(userMap.values())
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.duration_seconds_used - b.duration_seconds_used;
      })
      .map((r, idx) => ({
        rank: idx + 1,
        username: r.username,
        fullName: r.full_name,
        score: r.score,
        maxScore: r.max_score,
        durationSecondsUsed: r.duration_seconds_used,
        submittedAt: r.submitted_at,
        isCurrentUser: r.username === currentUsername,
      }));
    const topStep = rankedStep.slice(0, 10);
    const meInStep = rankedStep.find((e) => e.isCurrentUser);
    if (meInStep && meInStep.rank > 10) {
      topStep.push(meInStep);
    }
    stepLeaderboards[stepNum] = topStep;
  }

  return {
    currentStreakDays: streaks.currentStreakDays,
    bestStreakDays: streaks.bestStreakDays,
    activeToday: streaks.activeToday,
    badges,
    sectionRadar: radar.sectionRadar,
    strongestSection: radar.strongestSection,
    weakestSection: radar.weakestSection,
    recommendationText: radar.recommendationText,
    classLeaderboard: topClass,
    currentUserRank: currentRankEntry ? currentRankEntry.rank : null,
    totalActiveClassMembers: activeMembers.length,
    stepLeaderboards,
  };
}
