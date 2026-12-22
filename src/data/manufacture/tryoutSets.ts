import type {
  TryOutAttemptResult,
  TryOutDraftState,
  TryOutQuestion,
  TryOutSet,
} from '../../types/tryout';
import set01Raw from './tryout-set-01.json';
import set02Raw from './tryout-set-02.json';
import set03Raw from './tryout-set-03.json';

const TRYOUT_RESULTS_STORAGE_KEY = 'uchiha_manufacture_tryout_results_v1';
const TRYOUT_DRAFTS_STORAGE_KEY = 'uchiha_manufacture_tryout_drafts_v1';

interface RawTryOutOption {
  key: string;
  text?: string;
  label?: string;
  furigana?: string;
}

interface RawTryOutQuestion {
  id: string;
  number: number;
  section: 'teori' | 'praktik';
  type?: 'boolean' | 'multiple_choice';
  chapterRef?: number;
  questionJp?: string;
  question_jp?: string;
  furigana?: string;
  options: RawTryOutOption[];
  answer: string;
  translationId?: string;
  translation_id?: string;
  explanationId?: string;
  explanation_id?: string;
  imagePath?: string;
  image?: { required: boolean; src?: string; caption?: string };
}

function normalizeTryOutQuestions(rawList: RawTryOutQuestion[]): TryOutQuestion[] {
  return rawList.map((q) => {
    const cleanOptions = (q.options || []).map((opt) => {
      const rawText = opt.label ?? opt.text ?? '';
      // Strip redundant leading "A. " / "B. " prefix since UI renders option key badge separately
      const stripped = rawText.replace(/^[A-D]\.\s*/, '');
      return {
        key: opt.key,
        label: stripped,
        furigana: opt.furigana,
      };
    });

    const image = q.image
      ? q.image
      : q.imagePath
      ? { required: true, src: q.imagePath }
      : { required: false };

    return {
      id: q.id,
      number: q.number,
      section: q.section,
      type: q.type ?? (q.section === 'teori' ? 'boolean' : 'multiple_choice'),
      question_jp: q.question_jp ?? q.questionJp ?? '',
      furigana: q.furigana,
      options: cleanOptions,
      answer: q.answer,
      translation_id: q.translation_id ?? q.translationId ?? '',
      explanation_id: q.explanation_id ?? q.explanationId ?? '',
      image,
    };
  });
}

/**
 * Slot JSON per set (Set 1–20).
 * Materi hasil ekspor Try_Out_SSW_Manufaktur_10_Set.docx (Set 1–10)
 * dan Set_11-20.docx (Set 11–20) dapat dimasukkan ke map ini per nomor set
 * tanpa mengubah komponen UI.
 */
const TRYOUT_QUESTION_OVERRIDES: Partial<Record<number, TryOutQuestion[]>> = {
  1: normalizeTryOutQuestions(set01Raw.questions as RawTryOutQuestion[]),
  2: normalizeTryOutQuestions(set02Raw.questions as RawTryOutQuestion[]),
  3: normalizeTryOutQuestions(set03Raw.questions as RawTryOutQuestion[]),
};

export const TRYOUT_SETS: TryOutSet[] = Array.from({ length: 20 }, (_, idx) => {
  const setNumber = idx + 1;
  const padded = String(setNumber).padStart(2, '0');
  const questions = TRYOUT_QUESTION_OVERRIDES[setNumber] || [];
  const sourceLabel =
    setNumber <= 10
      ? 'Try_Out_SSW_Manufaktur_10_Set.docx'
      : 'Set_11-20.docx';

  return {
    setNumber,
    id: `set-${padded}`,
    title: `Try Out Set ${setNumber}`,
    subtitle: '40 Soal Teori (学科) · 10 Soal Praktik (実技)',
    sourceLabel,
    teoriCount: 40,
    praktikCount: 10,
    totalQuestions: 50,
    questions,
  };
});

export function getTryOutSet(setNumber: number): TryOutSet | null {
  return TRYOUT_SETS.find((s) => s.setNumber === setNumber) || null;
}

export function evaluateTryOutSet(
  set: TryOutSet,
  answers: Record<string, string>,
): TryOutAttemptResult {
  const teoriQuestions = set.questions.filter((q) => q.section === 'teori');
  const praktikQuestions = set.questions.filter((q) => q.section === 'praktik');

  let teoriScore = 0;
  for (const q of teoriQuestions) {
    if (answers[q.id] && answers[q.id] === q.answer) {
      teoriScore += 1;
    }
  }

  let praktikScore = 0;
  for (const q of praktikQuestions) {
    if (answers[q.id] && answers[q.id] === q.answer) {
      praktikScore += 1;
    }
  }

  return {
    setNumber: set.setNumber,
    teoriScore,
    praktikScore,
    totalScore: teoriScore + praktikScore,
    teoriTotal: teoriQuestions.length || set.teoriCount,
    praktikTotal: praktikQuestions.length || set.praktikCount,
    totalQuestions: set.questions.length || set.totalQuestions,
    answers: { ...answers },
    completedAt: new Date().toISOString(),
  };
}

export function loadTryOutResults(): Record<number, TryOutAttemptResult> {
  try {
    const raw = localStorage.getItem(TRYOUT_RESULTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, TryOutAttemptResult>;
    const normalized: Record<number, TryOutAttemptResult> = {};
    for (const [k, v] of Object.entries(parsed || {})) {
      const num = Number(k);
      if (Number.isFinite(num) && v && typeof v.totalScore === 'number') {
        normalized[num] = v;
      }
    }
    return normalized;
  } catch {
    return {};
  }
}

export function saveTryOutResult(
  result: TryOutAttemptResult,
): Record<number, TryOutAttemptResult> {
  const current = loadTryOutResults();
  const next: Record<number, TryOutAttemptResult> = {
    ...current,
    [result.setNumber]: result,
  };
  try {
    localStorage.setItem(TRYOUT_RESULTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function loadAllTryOutDrafts(): Record<number, TryOutDraftState> {
  try {
    const raw = localStorage.getItem(TRYOUT_DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, TryOutDraftState>;
    const normalized: Record<number, TryOutDraftState> = {};
    for (const [k, v] of Object.entries(parsed || {})) {
      const num = Number(k);
      if (Number.isFinite(num) && v && typeof v.currentIndex === 'number') {
        normalized[num] = v;
      }
    }
    return normalized;
  } catch {
    return {};
  }
}

export function loadTryOutDraft(setNumber: number): TryOutDraftState | null {
  const all = loadAllTryOutDrafts();
  return all[setNumber] || null;
}

export function saveTryOutDraft(draft: TryOutDraftState): void {
  try {
    const current = loadAllTryOutDrafts();
    current[draft.setNumber] = draft;
    localStorage.setItem(TRYOUT_DRAFTS_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}

export function clearTryOutDraft(setNumber: number): void {
  try {
    const current = loadAllTryOutDrafts();
    delete current[setNumber];
    localStorage.setItem(TRYOUT_DRAFTS_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}
