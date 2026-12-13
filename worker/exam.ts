import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ActiveExamState,
  ExamAttempt,
  JftSection,
  QuestionEvaluation,
  SectionScoreBreakdown,
} from '../src/types/jft';
import {
  appendActivityEvent,
  isOpenCrucialStep,
  mapAttemptRow,
  mapQuestionRow,
  mapStepRow,
  type DbActiveExamRow,
  type DbAttemptRow,
  type DbQuestionRow,
  type DbStepRow,
  type DbStudentRow,
} from './supabase';

export const VALID_SECTIONS: JftSection[] = [
  'MOJI_GOI',
  'KAIWA_HYOGEN',
  'CHOKAI',
  'DOKKAI',
];

export async function gradeAndFinalizeExam(
  supabase: SupabaseClient,
  student: DbStudentRow,
  active: DbActiveExamRow,
  autoSubmitted: boolean,
): Promise<{ attempt: ExamAttempt; unlockedStep: number }> {
  const [{ data: stepRow }, { data: questionRows, error: qErr }] = await Promise.all([
    supabase
      .from('steps')
      .select('step_number, title, subtitle, duration_minutes, passing_score, max_score')
      .eq('step_number', active.step_number)
      .maybeSingle<DbStepRow>(),
    supabase
      .from('questions')
      .select('*')
      .eq('step_number', active.step_number)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
  ]);

  if (qErr) {
    throw new Error(`Gagal memuat soal ujian: ${qErr.message}`);
  }

  const stepInfo = stepRow
    ? mapStepRow(stepRow)
    : {
        stepNumber: active.step_number,
        title: `Step ${active.step_number}`,
        subtitle: '',
        durationMinutes: 60,
        passingScore: 220,
        maxScore: 250,
      };

  const questions = (questionRows || []).map((row) => mapQuestionRow(row as DbQuestionRow));
  const totalQuestions = questions.length;
  const maxScore = stepInfo.maxScore || 250;
  const passingScore = stepInfo.passingScore || 220;

  const sectionBuckets: Record<
    JftSection,
    { correct: number; total: number; earnedWeight: number; totalWeight: number }
  > = {
    MOJI_GOI: { correct: 0, total: 0, earnedWeight: 0, totalWeight: 0 },
    KAIWA_HYOGEN: { correct: 0, total: 0, earnedWeight: 0, totalWeight: 0 },
    CHOKAI: { correct: 0, total: 0, earnedWeight: 0, totalWeight: 0 },
    DOKKAI: { correct: 0, total: 0, earnedWeight: 0, totalWeight: 0 },
  };

  let correctCount = 0;
  let totalWeight = 0;
  let earnedWeight = 0;
  const optionKeys = ['A', 'B', 'C', 'D'] as const;
  const answers = active.answers || {};

  const evaluations: QuestionEvaluation[] = questions.map((q, idx) => {
    const qWeight = typeof q.points === 'number' && q.points > 0 ? q.points : 1;
    totalWeight += qWeight;

    const selectedRaw = answers[q.id];
    const selectedIndex =
      typeof selectedRaw === 'number' && selectedRaw >= 0 && selectedRaw < q.options.length
        ? selectedRaw
        : null;
    const selectedKey = selectedIndex !== null ? optionKeys[selectedIndex] : null;
    const correctKey = optionKeys[q.correctIndex] || 'A';
    const isCorrect = selectedIndex === q.correctIndex;

    if (isCorrect) {
      correctCount += 1;
      earnedWeight += qWeight;
    }

    sectionBuckets[q.section].total += 1;
    sectionBuckets[q.section].totalWeight += qWeight;
    if (isCorrect) {
      sectionBuckets[q.section].correct += 1;
      sectionBuckets[q.section].earnedWeight += qWeight;
    }

    let specificWrongReason: string | undefined;
    if (!isCorrect) {
      if (selectedKey && q.wrongReasons?.[selectedKey]) {
        specificWrongReason = q.wrongReasons[selectedKey];
      } else if (selectedIndex !== null && q.optionExplanations?.[selectedIndex]) {
        specificWrongReason = q.optionExplanations[selectedIndex];
      } else if (selectedIndex === null) {
        specificWrongReason = 'Soal belum dijawab sebelum batas waktu 60 menit berakhir.';
      }
    }

    return {
      questionId: q.id,
      questionNumber: idx + 1,
      section: q.section,
      promptJp: q.promptJp,
      promptId: q.promptId,
      highlightTargets: q.highlightTargets,
      options: q.options,
      optionImages: q.optionImages,
      selectedIndex,
      selectedKey,
      correctIndex: q.correctIndex,
      correctKey,
      isCorrect,
      explanation: q.explanation,
      specificWrongReason,
      wrongReasons: q.wrongReasons,
      imageUrl: q.imageUrl,
      audioUrl: q.audioUrl,
      audioScriptJp: q.audioScriptJp,
    };
  });

  const score = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * maxScore) : 0;
  const passed = score >= passingScore;

  const sectionBreakdown: SectionScoreBreakdown[] = VALID_SECTIONS.map((sec) => {
    const b = sectionBuckets[sec];
    const maxPts = totalWeight > 0 ? Math.round((b.totalWeight / totalWeight) * maxScore) : 0;
    const earnedPts = totalWeight > 0 ? Math.round((b.earnedWeight / totalWeight) * maxScore) : 0;
    return {
      section: sec,
      correct: b.correct,
      total: b.total,
      earnedPoints: earnedPts,
      maxPoints: maxPts,
    };
  });

  const nowMs = Date.now();
  const startedAtMs = new Date(active.started_at).getTime();
  const maxDurationSec = stepInfo.durationMinutes * 60;
  const durationSecondsUsed = Math.min(
    maxDurationSec,
    Math.max(1, Math.round((nowMs - startedAtMs) / 1000)),
  );

  const submittedAt = new Date(nowMs).toISOString();
  const attempt: ExamAttempt = {
    id: active.attempt_id,
    username: student.username,
    fullName: student.full_name,
    stepNumber: active.step_number,
    stepTitle: stepInfo.title,
    startedAt: active.started_at,
    submittedAt,
    durationSecondsUsed,
    autoSubmitted,
    score,
    maxScore,
    passingScore,
    passed,
    correctCount,
    totalQuestions,
    sectionBreakdown,
    evaluations,
  };

  let nextUnlockedStep = student.unlocked_step;
  if (passed && !isOpenCrucialStep(active.step_number) && student.unlocked_step <= active.step_number) {
    nextUnlockedStep = active.step_number + 1;
  }

  const nextDrafts: Record<string, ActiveExamState> = { ...(student.saved_drafts || {}) };
  delete nextDrafts[String(active.step_number)];

  let finalAttempt = attempt;
  let finalUnlockedStep = nextUnlockedStep;
  let alreadyRecorded = false;

  const { error: insertErr } = await supabase.from('exam_attempts').insert({
    id: attempt.id,
    username: attempt.username,
    full_name: attempt.fullName,
    step_number: attempt.stepNumber,
    step_title: attempt.stepTitle,
    started_at: attempt.startedAt,
    submitted_at: attempt.submittedAt,
    duration_seconds_used: attempt.durationSecondsUsed,
    auto_submitted: attempt.autoSubmitted,
    score: attempt.score,
    max_score: attempt.maxScore,
    passing_score: attempt.passingScore,
    passed: attempt.passed,
    correct_count: attempt.correctCount,
    total_questions: attempt.totalQuestions,
    section_breakdown: attempt.sectionBreakdown,
    evaluations: attempt.evaluations,
  });

  if (insertErr) {
    const isDuplicate =
      insertErr.code === '23505' ||
      insertErr.message.toLowerCase().includes('duplicate key');
    if (!isDuplicate) {
      throw new Error(`Gagal menyimpan hasil ujian: ${insertErr.message}`);
    }
    alreadyRecorded = true;
    const { data: existingRow } = await supabase
      .from('exam_attempts')
      .select('*')
      .eq('id', attempt.id)
      .maybeSingle<DbAttemptRow>();
    if (existingRow) {
      finalAttempt = mapAttemptRow(existingRow);
      if (
        finalAttempt.passed &&
        !isOpenCrucialStep(finalAttempt.stepNumber) &&
        student.unlocked_step <= finalAttempt.stepNumber
      ) {
        finalUnlockedStep = finalAttempt.stepNumber + 1;
      }
    }
  }

  const cleanupTasks: PromiseLike<unknown>[] = [
    supabase.from('active_exams').delete().eq('username', student.username).eq('attempt_id', active.attempt_id),
    supabase
      .from('students')
      .update({
        unlocked_step: finalUnlockedStep,
        saved_drafts: nextDrafts,
        last_active_at: submittedAt,
      })
      .eq('username', student.username),
  ];

  if (!alreadyRecorded) {
    cleanupTasks.push(
      appendActivityEvent(supabase, {
        type: 'EXAM_SUBMITTED',
        username: student.username,
        fullName: student.full_name,
        stepNumber: finalAttempt.stepNumber,
        score: finalAttempt.score,
        passed: finalAttempt.passed,
        detail: `${autoSubmitted ? 'Auto-submit' : 'Selesai'} Step ${finalAttempt.stepNumber}: ${finalAttempt.score}/${finalAttempt.maxScore} (${finalAttempt.passed ? 'LULUS' : 'TIDAK LULUS'})`,
      }),
    );
  }

  await Promise.all(cleanupTasks);

  return { attempt: finalAttempt, unlockedStep: finalUnlockedStep };
}
