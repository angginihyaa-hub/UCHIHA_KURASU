import type {
  TryOutAttemptResult,
  TryOutDraftState,
  TryOutQuestion,
  TryOutSet,
} from '../../types/tryout';
import set01Raw from './tryout-set-01.json';
import set02Raw from './tryout-set-02.json';
import set03Raw from './tryout-set-03.json';
import set04Raw from './tryout-set-04.json';
import set05Raw from './tryout-set-05.json';
import set06Raw from './tryout-set-06.json';
import set07Raw from './tryout-set-07.json';
import set08Raw from './tryout-set-08.json';
import set09Raw from './tryout-set-09.json';
import set10Raw from './tryout-set-10.json';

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
  4: normalizeTryOutQuestions(set04Raw.questions as RawTryOutQuestion[]),
  5: normalizeTryOutQuestions(set05Raw.questions as RawTryOutQuestion[]),
  6: normalizeTryOutQuestions(set06Raw.questions as RawTryOutQuestion[]),
  7: normalizeTryOutQuestions(set07Raw.questions as RawTryOutQuestion[]),
  8: normalizeTryOutQuestions(set08Raw.questions as RawTryOutQuestion[]),
  9: normalizeTryOutQuestions(set09Raw.questions as RawTryOutQuestion[]),
  10: normalizeTryOutQuestions(set10Raw.questions as RawTryOutQuestion[]),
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

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function createRandomTryOutOrder(questions: TryOutQuestion[]): {
  questionOrder: string[];
  optionOrderById: Record<string, string[]>;
} {
  const shuffled = shuffleArray(questions);
  const questionOrder = shuffled.map((q) => q.id);
  const optionOrderById: Record<string, string[]> = {};

  for (const q of shuffled) {
    if (q.type === 'multiple_choice' && q.options.length > 2) {
      optionOrderById[q.id] = shuffleArray(q.options.map((o) => o.key));
    }
  }

  return { questionOrder, optionOrderById };
}

export function applyTryOutRandomOrder(
  questions: TryOutQuestion[],
  questionOrder?: string[],
  optionOrderById?: Record<string, string[]>,
): TryOutQuestion[] {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const ordered: TryOutQuestion[] = [];
  if (questionOrder && questionOrder.length > 0) {
    for (const id of questionOrder) {
      const found = byId.get(id);
      if (found) {
        ordered.push(found);
        byId.delete(id);
      }
    }
  }
  for (const rest of byId.values()) {
    ordered.push(rest);
  }

  const letters = ['A', 'B', 'C', 'D'];
  return ordered.map((q, idx) => {
    const customOptKeys = optionOrderById?.[q.id];
    if (
      q.type !== 'multiple_choice' ||
      !customOptKeys ||
      customOptKeys.length === 0
    ) {
      return { ...q, number: idx + 1 };
    }

    const optByKey = new Map(q.options.map((o) => [o.key, o]));
    const reorderedRaw: typeof q.options = [];
    for (const k of customOptKeys) {
      const foundOpt = optByKey.get(k);
      if (foundOpt) {
        reorderedRaw.push(foundOpt);
        optByKey.delete(k);
      }
    }
    for (const restOpt of optByKey.values()) {
      reorderedRaw.push(restOpt);
    }

    let newAnswerKey = q.answer;
    const newOptions = reorderedRaw.map((opt, optIdx) => {
      const newKey = letters[optIdx] || String(optIdx + 1);
      if (opt.key === q.answer) {
        newAnswerKey = newKey;
      }
      return {
        ...opt,
        key: newKey,
      };
    });

    return {
      ...q,
      number: idx + 1,
      options: newOptions,
      answer: newAnswerKey,
    };
  });
}

export function evaluateTryOutSet(
  set: TryOutSet,
  answers: Record<string, string>,
  questionsOverride?: TryOutQuestion[],
): TryOutAttemptResult {
  const sourceQuestions = questionsOverride || set.questions;
  const teoriQuestions = sourceQuestions.filter((q) => q.section === 'teori');
  const praktikQuestions = sourceQuestions.filter((q) => q.section === 'praktik');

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
