import type {
  ManufactureChapterFile,
  ManufactureChapterMeta,
  ManufactureChapterProgress,
  ManufactureKotobaGroupFile,
  ManufactureKotobaGroupMeta,
  ManufactureKotobaSetProgress,
  ManufactureOption,
  ManufactureQuestion,
} from '../../types/manufacture';
import bab5 from './bab-5.json';
import bab6 from './bab-6.json';
import bab7 from './bab-7.json';
import bab8 from './bab-8.json';
import bab9 from './bab-9.json';
import bab11 from './bab-11.json';
import bab12 from './bab-12.json';
import bab14 from './bab-14.json';
import bab16 from './bab-16.json';
import kotobaBab12 from './kotoba-bab-1-2.json';
import kotobaBab34 from './kotoba-bab-3-4.json';
import kotobaBab56 from './kotoba-bab-5-6.json';
import kotobaBab78 from './kotoba-bab-7-8.json';
import kotobaBab910 from './kotoba-bab-9-10.json';

export const MANUFACTURE_COVER_URL = '/images/manufacture-cover.jpg';
export const MANUFACTURE_PROGRESS_KEY = 'to_uchiha_manufacture_progress_v1';
export const MANUFACTURE_KOTOBA_PROGRESS_KEY = 'to_uchiha_manufacture_kotoba_progress_v1';
export const MANUFACTURE_KOTOBA_MASTERED_KEY = 'to_uchiha_manufacture_kotoba_mastered_v1';

export const MANUFACTURE_CHAPTERS: ManufactureChapterMeta[] = [
  {
    bab: 5,
    slug: 'bab-5',
    section: 'teori',
    title: 'Soal Teori 1',
    subtitle: 'Keselamatan Kerja, 5S, APD & Hiyari Hatto',
    questionCount: 30,
    questionTypeLabel: 'Benar/Salah',
    accentBg: 'bg-orange-50 dark:bg-orange-500/15',
    accentBorder: 'border-orange-200 dark:border-orange-400/30',
    accentText: 'text-orange-700 dark:text-orange-300',
  },
  {
    bab: 6,
    slug: 'bab-6',
    section: 'teori',
    title: 'Soal Teori 2',
    subtitle: 'Manajemen Mutu, Alat Ukur, Gambar & Bahan Kimia',
    questionCount: 30,
    questionTypeLabel: 'Benar/Salah',
    accentBg: 'bg-amber-50 dark:bg-amber-500/15',
    accentBorder: 'border-amber-200 dark:border-amber-400/30',
    accentText: 'text-amber-700 dark:text-amber-300',
  },
  {
    bab: 7,
    slug: 'bab-7',
    section: 'praktik',
    title: 'Soal Praktik 1',
    subtitle: 'Prosedur Mesin, Alat Ukur & Penanganan Darurat',
    questionCount: 25,
    questionTypeLabel: 'Pilihan Ganda',
    accentBg: 'bg-indigo-50 dark:bg-indigo-500/15',
    accentBorder: 'border-indigo-200 dark:border-indigo-400/30',
    accentText: 'text-indigo-700 dark:text-indigo-300',
  },
  {
    bab: 8,
    slug: 'bab-8',
    section: 'praktik',
    title: 'Soal Praktik 2',
    subtitle: 'Inspeksi Produk, Torsi, Poka-yoke & Pemeliharaan',
    questionCount: 25,
    questionTypeLabel: 'Pilihan Ganda',
    accentBg: 'bg-blue-50 dark:bg-blue-500/15',
    accentBorder: 'border-blue-200 dark:border-blue-400/30',
    accentText: 'text-blue-700 dark:text-blue-300',
  },
  {
    bab: 9,
    slug: 'bab-9',
    section: 'kotoba',
    title: 'Bahasa Jepang di Pabrik',
    subtitle: 'Kosakata Kerja, Rambu Keselamatan & 報連相',
    questionCount: 20,
    questionTypeLabel: 'Pilihan Ganda',
    accentBg: 'bg-rose-50 dark:bg-rose-500/15',
    accentBorder: 'border-rose-200 dark:border-rose-400/30',
    accentText: 'text-rose-700 dark:text-rose-300',
  },
  {
    bab: 11,
    slug: 'bab-11',
    section: 'teori',
    title: 'Tambahan Soal Teori 3',
    subtitle: 'Listrik, Crane/Forklift, Pelarut & Heatstroke',
    questionCount: 25,
    questionTypeLabel: 'Benar/Salah',
    accentBg: 'bg-emerald-50 dark:bg-emerald-500/15',
    accentBorder: 'border-emerald-200 dark:border-emerald-400/30',
    accentText: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    bab: 12,
    slug: 'bab-12',
    section: 'praktik',
    title: 'Tambahan Soal Praktik 3 Bergambar',
    subtitle: 'Rambu JIS, Pembacaan Skala & Ilustrasi Keselamatan',
    questionCount: 15,
    questionTypeLabel: 'Pilihan Ganda',
    hasImages: true,
    accentBg: 'bg-purple-50 dark:bg-purple-500/15',
    accentBorder: 'border-purple-200 dark:border-purple-400/30',
    accentText: 'text-purple-700 dark:text-purple-300',
  },
  {
    bab: 14,
    slug: 'bab-14',
    section: 'praktik',
    title: 'Kategori Listrik & Elektronik',
    subtitle: 'ESD, Solder (はんだ), PCB, Multimeter & Isolasi',
    questionCount: 20,
    questionTypeLabel: 'Pilihan Ganda',
    accentBg: 'bg-cyan-50 dark:bg-cyan-500/15',
    accentBorder: 'border-cyan-200 dark:border-cyan-400/30',
    accentText: 'text-cyan-700 dark:text-cyan-300',
  },
  {
    bab: 16,
    slug: 'bab-16',
    section: 'praktik',
    title: 'Kategori Permukaan Logam',
    subtitle: 'Plating (めっき), Anodizing, Pengecatan & Perlakuan Panas',
    questionCount: 20,
    questionTypeLabel: 'Pilihan Ganda',
    accentBg: 'bg-slate-100 dark:bg-slate-500/20',
    accentBorder: 'border-slate-300 dark:border-slate-400/30',
    accentText: 'text-slate-700 dark:text-slate-300',
  },
];

function extractQuestions(
  raw: ManufactureQuestion[] | ManufactureChapterFile,
): ManufactureQuestion[] {
  return Array.isArray(raw) ? raw : raw.questions || [];
}

const QUESTIONS_BY_BAB: Record<number, ManufactureQuestion[]> = {
  5: extractQuestions(bab5 as ManufactureQuestion[] | ManufactureChapterFile),
  6: extractQuestions(bab6 as ManufactureQuestion[] | ManufactureChapterFile),
  7: extractQuestions(bab7 as ManufactureQuestion[] | ManufactureChapterFile),
  8: extractQuestions(bab8 as ManufactureQuestion[] | ManufactureChapterFile),
  9: extractQuestions(bab9 as ManufactureQuestion[] | ManufactureChapterFile),
  11: extractQuestions(bab11 as ManufactureQuestion[] | ManufactureChapterFile),
  12: extractQuestions(bab12 as ManufactureQuestion[] | ManufactureChapterFile),
  14: extractQuestions(bab14 as ManufactureQuestion[] | ManufactureChapterFile),
  16: extractQuestions(bab16 as ManufactureQuestion[] | ManufactureChapterFile),
};

export function getManufactureQuestions(bab: number): ManufactureQuestion[] {
  return QUESTIONS_BY_BAB[bab] || [];
}

function shuffleInPlace<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function randomizeManufactureQuestions(
  rawQuestions: ManufactureQuestion[],
): ManufactureQuestion[] {
  const shuffledQuestions = shuffleInPlace(rawQuestions);
  const letters = ['A', 'B', 'C', 'D'];

  return shuffledQuestions.map((q, qIdx) => {
    // Keep boolean ○ / × options in natural order; shuffle multiple-choice A-D options
    if (q.type !== 'multiple_choice' || q.options.length <= 2) {
      return {
        ...q,
        number: qIdx + 1,
      };
    }

    const correctIdx = getManufactureCorrectIndex(q);
    const tagged = q.options.map((opt, idx) => ({
      opt,
      isCorrect: idx === correctIdx,
    }));
    const shuffledOpts = shuffleInPlace(tagged);
    const newCorrectIdx = Math.max(
      0,
      shuffledOpts.findIndex((item) => item.isCorrect),
    );

    const normalizedOpts: ManufactureOption[] = shuffledOpts.map((item, idx) => {
      const label = getManufactureOptionLabel(item.opt);
      return {
        key: letters[idx] || String(idx + 1),
        label,
      };
    });

    return {
      ...q,
      number: qIdx + 1,
      options: normalizedOpts,
      answer: newCorrectIdx,
    };
  });
}

export function getManufactureOptionLabel(opt: ManufactureOption): string {
  return typeof opt === 'string' ? opt : opt.label;
}

export function getManufactureOptionKey(
  opt: ManufactureOption,
  idx: number,
  type: ManufactureQuestion['type'],
): string {
  if (typeof opt !== 'string' && opt.key) return opt.key;
  if (type === 'boolean') return idx === 0 ? '○' : '×';
  return ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
}

export function getManufactureCorrectIndex(q: ManufactureQuestion): number {
  if (typeof q.answer === 'number' && Number.isInteger(q.answer)) {
    return q.answer;
  }
  const ansStr = String(q.answer).trim().toLowerCase();
  const idx = q.options.findIndex((opt) => {
    if (typeof opt === 'string') {
      return opt.trim().toLowerCase() === ansStr;
    }
    return (
      opt.key.trim().toLowerCase() === ansStr ||
      opt.label.trim().toLowerCase() === ansStr
    );
  });
  return idx >= 0 ? idx : 0;
}

export function isManufactureAnswerCorrect(
  q: ManufactureQuestion,
  selectedIdx: number | undefined,
): boolean {
  if (selectedIdx === undefined) return false;
  return selectedIdx === getManufactureCorrectIndex(q);
}

export function loadManufactureProgress(): Record<number, ManufactureChapterProgress> {
  try {
    const raw = window.localStorage.getItem(MANUFACTURE_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveManufactureChapterScore(
  bab: number,
  score: number,
  totalQuestions: number,
): Record<number, ManufactureChapterProgress> {
  const current = loadManufactureProgress();
  const prev = current[bab];
  const intScore = Math.round(score);
  const next: Record<number, ManufactureChapterProgress> = {
    ...current,
    [bab]: {
      bab,
      bestScore: prev ? Math.max(prev.bestScore, intScore) : intScore,
      totalQuestions,
      lastAttemptAt: new Date().toISOString(),
    },
  };
  try {
    window.localStorage.setItem(MANUFACTURE_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota issues
  }
  return next;
}

export const MANUFACTURE_KOTOBA_GROUPS: ManufactureKotobaGroupMeta[] = [
  {
    groupId: 'bab-1-2',
    chaptersLabel: 'Bab 1 & 2',
    titleId: 'Kotoba Bab 1 & 2 (Gambaran Ujian & K3)',
    titleJp: '試験の概要と学び方 ／ 安全衛生',
    totalSets: 5,
    questionsPerSet: 49,
    totalQuestions: 245,
    accentBg: 'bg-rose-50 dark:bg-rose-500/15',
    accentBorder: 'border-rose-200 dark:border-rose-400/30',
    accentText: 'text-rose-700 dark:text-rose-300',
  },
  {
    groupId: 'bab-3-4',
    chaptersLabel: 'Bab 3 & 4',
    titleId: 'Kotoba Bab 3 & 4 (Pengendalian Mutu & Umum)',
    titleJp: '品質管理 ／ 一般知識',
    totalSets: 5,
    questionsPerSet: 33,
    totalQuestions: 165,
    accentBg: 'bg-pink-50 dark:bg-pink-500/15',
    accentBorder: 'border-pink-200 dark:border-pink-400/30',
    accentText: 'text-pink-700 dark:text-pink-300',
  },
  {
    groupId: 'bab-5-6',
    chaptersLabel: 'Bab 5 & 6',
    titleId: 'Kotoba Bab 5 & 6 (Inspeksi & Pengukuran)',
    titleJp: '検査 ／ 測定',
    totalSets: 5,
    questionsPerSet: '41–42',
    totalQuestions: 207,
    accentBg: 'bg-fuchsia-50 dark:bg-fuchsia-500/15',
    accentBorder: 'border-fuchsia-200 dark:border-fuchsia-400/30',
    accentText: 'text-fuchsia-700 dark:text-fuchsia-300',
  },
  {
    groupId: 'bab-7-8',
    chaptersLabel: 'Bab 7 & 8',
    titleId: 'Kotoba Bab 7 & 8 (Gambar Teknik & Operasi Mesin)',
    titleJp: '製図 ／ 機械の操作・管理',
    totalSets: 5,
    questionsPerSet: 36,
    totalQuestions: 180,
    accentBg: 'bg-violet-50 dark:bg-violet-500/15',
    accentBorder: 'border-violet-200 dark:border-violet-400/30',
    accentText: 'text-violet-700 dark:text-violet-300',
  },
  {
    groupId: 'bab-9-10',
    chaptersLabel: 'Bab 9 & 10',
    titleId: 'Kotoba Bab 9 & 10 (Logam, Listrik, Cetak, Cat & Kemas)',
    titleJp: '金属材料、金属加工 ／ 電気機器、成形、塗装、包装、アルミニウム圧延、押出製品製造',
    totalSets: 5,
    questionsPerSet: 49,
    totalQuestions: 245,
    accentBg: 'bg-teal-50 dark:bg-teal-500/15',
    accentBorder: 'border-teal-200 dark:border-teal-400/30',
    accentText: 'text-teal-700 dark:text-teal-300',
  },
];

const KOTOBA_GROUP_FILES: Record<string, ManufactureKotobaGroupFile> = {
  'bab-1-2': kotobaBab12 as ManufactureKotobaGroupFile,
  'bab-3-4': kotobaBab34 as ManufactureKotobaGroupFile,
  'bab-5-6': kotobaBab56 as ManufactureKotobaGroupFile,
  'bab-7-8': kotobaBab78 as ManufactureKotobaGroupFile,
  'bab-9-10': kotobaBab910 as ManufactureKotobaGroupFile,
};

export function getManufactureKotobaGroupFile(
  groupId: string,
): ManufactureKotobaGroupFile | undefined {
  return KOTOBA_GROUP_FILES[groupId];
}

export function parseManufactureKotobaTerm(rawKotoba: string): {
  headword: string;
  furigana?: string;
} {
  const match = rawKotoba.match(/^(.*)（([^（）]+)）$/);
  if (!match) {
    return { headword: rawKotoba };
  }
  const prefix = match[1].trim();
  const reading = match[2].trim();
  // Only split as furigana if trailing parentheses contain pure kana (and not just "な")
  if (
    reading !== 'な' &&
    /^[\u3040-\u309F\u30A0-\u30FFー・\s]+$/.test(reading)
  ) {
    return { headword: prefix, furigana: reading };
  }
  return { headword: rawKotoba };
}

function classifyMeaningBucket(meaning: string): string {
  const lower = meaning.trim().toLowerCase();
  if (/^(me|mem|men|meng|meny)[a-z]/.test(lower)) return 'verb-me';
  if (/^(di|ter)[a-z]/.test(lower)) return 'verb-passive';
  if (/^(ber|ke|se)[a-z]/.test(lower)) return 'verb-ber';
  if (/^(pe|pem|pen|peng|peny|per)[a-z].*(an|nya)?/.test(lower)) return 'noun-pe';
  if (/^(alat|mesin|pengukur|mikrometer|jangka|gauge|meter|saklar|sakelar|kabel|tombol|panel)/.test(lower)) {
    return 'tool-device';
  }
  if (/^(suhu|tekanan|kecepatan|tegangan|arus|hambatan|ukuran|diameter|toleransi|kekuatan|kekerasan|kebisingan)/.test(lower)) {
    return 'measurement-prop';
  }
  if (/^(dilarang|wajib|bahaya|awas|peringatan|hati-hati)/.test(lower)) return 'safety-rule';
  return 'general-noun';
}

function scoreDistractorSimilarity(
  targetMeaning: string,
  targetBucket: string,
  candidateMeaning: string,
): number {
  const candLower = candidateMeaning.trim().toLowerCase();
  const targetLower = targetMeaning.trim().toLowerCase();
  if (candLower === targetLower) return -999;

  let score = 0;
  if (classifyMeaningBucket(candidateMeaning) === targetBucket) score += 50;

  const targetWords = targetLower.split(/[\s,;()/]+/).filter((w) => w.length >= 3);
  const candWords = candLower.split(/[\s,;()/]+/).filter((w) => w.length >= 3);
  for (const w of targetWords) {
    if (candWords.includes(w)) score += 35;
    else if (candWords.some((cw) => cw.slice(0, 4) === w.slice(0, 4))) score += 15;
  }

  const lenDiff = Math.abs(targetLower.length - candLower.length);
  score += Math.max(0, 20 - lenDiff);
  return score;
}

export function getManufactureKotobaSetQuestions(
  groupId: string,
  setNumber: number,
): ManufactureQuestion[] {
  const group = KOTOBA_GROUP_FILES[groupId];
  if (!group) return [];
  const setObj = group.sets.find((s) => s.set === setNumber);
  if (!setObj) return [];
  const keyArr = group.answerKey[`set-${setNumber}`] || [];

  // Build pool of all real Indonesian meanings in this group for tricky, same-category distractors
  const allGroupMeanings: string[] = [];
  const seenMeanings = new Set<string>();
  for (const s of group.sets) {
    const sKeys = group.answerKey[`set-${s.set}`] || [];
    s.questions.forEach((item, i) => {
      const a1 = sKeys[i] ?? 1;
      const cIdx = Math.max(0, Math.min(item.options.length - 1, a1 - 1));
      const m = (item.options[cIdx] || '').trim();
      const norm = m.toLowerCase();
      if (m && !seenMeanings.has(norm)) {
        seenMeanings.add(norm);
        allGroupMeanings.push(m);
      }
    });
  }

  return setObj.questions.map((q, idx) => {
    const { headword, furigana } = parseManufactureKotobaTerm(q.kotoba);
    const ans1Based = keyArr[idx] ?? 1;
    const origCorrectIdx = Math.max(0, Math.min(q.options.length - 1, ans1Based - 1));
    const correctLabel = (q.options[origCorrectIdx] || '').trim();
    const targetBucket = classifyMeaningBucket(correctLabel);

    // Pick top confusable distractors from the group pool
    const rankedCandidates = allGroupMeanings
      .filter((m) => m.toLowerCase() !== correctLabel.toLowerCase())
      .map((m) => ({
        meaning: m,
        sim: scoreDistractorSimilarity(correctLabel, targetBucket, m),
      }))
      .sort((a, b) => b.sim - a.sim);

    const topPool = rankedCandidates.slice(0, 12);
    const pickedDistractors = shuffleInPlace(topPool)
      .slice(0, 3)
      .map((x) => x.meaning);

    // Fallback to original options if pool is smaller than 3
    while (pickedDistractors.length < 3) {
      const fallback = q.options.find(
        (o) =>
          o.trim().toLowerCase() !== correctLabel.toLowerCase() &&
          !pickedDistractors.some((d) => d.toLowerCase() === o.trim().toLowerCase()),
      );
      if (!fallback) break;
      pickedDistractors.push(fallback);
    }

    const combined = shuffleInPlace([
      { label: correctLabel, isCorrect: true },
      ...pickedDistractors.map((d) => ({ label: d, isCorrect: false })),
    ]);
    const finalCorrectIdx = Math.max(
      0,
      combined.findIndex((item) => item.isCorrect),
    );

    return {
      id: q.id,
      number: q.number ?? idx + 1,
      type: 'multiple_choice',
      question_jp: headword,
      furigana,
      options: combined.map((opt, optIdx) => ({
        key: ['A', 'B', 'C', 'D'][optIdx] || String(optIdx + 1),
        label: opt.label,
      })),
      answer: finalCorrectIdx,
      translation_id: `${q.kotoba} = ${correctLabel}`,
      explanation_id: `Arti yang tepat untuk kosakata 「${q.kotoba}」 adalah "${correctLabel}".`,
      image: { required: false },
    };
  });
}

export function getKotobaSetKey(groupId: string, setNumber: number): string {
  return `${groupId}:${setNumber}`;
}

export function loadManufactureKotobaProgress(): Record<
  string,
  ManufactureKotobaSetProgress
> {
  try {
    const raw = window.localStorage.getItem(MANUFACTURE_KOTOBA_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveManufactureKotobaSetScore(
  groupId: string,
  setNumber: number,
  score: number,
  totalQuestions: number,
): Record<string, ManufactureKotobaSetProgress> {
  const current = loadManufactureKotobaProgress();
  const setKey = getKotobaSetKey(groupId, setNumber);
  const prev = current[setKey];
  const intScore = Math.round(score);
  const next: Record<string, ManufactureKotobaSetProgress> = {
    ...current,
    [setKey]: {
      setKey,
      groupId,
      setNumber,
      bestScore: prev ? Math.max(prev.bestScore, intScore) : intScore,
      totalQuestions,
      lastAttemptAt: new Date().toISOString(),
    },
  };
  try {
    window.localStorage.setItem(
      MANUFACTURE_KOTOBA_PROGRESS_KEY,
      JSON.stringify(next),
    );
  } catch {
    // ignore storage quota issues
  }
  return next;
}

export interface ManufactureKotobaFlashcardItem {
  id: string;
  groupId: string;
  setNumber: number;
  number: number;
  headword: string;
  furigana?: string;
  meaningId: string;
}

export function getManufactureKotobaFlashcards(
  groupId: string,
  setNumber?: number,
): ManufactureKotobaFlashcardItem[] {
  const group = KOTOBA_GROUP_FILES[groupId];
  if (!group) return [];
  const targetSets =
    setNumber !== undefined
      ? group.sets.filter((s) => s.set === setNumber)
      : group.sets;

  const cards: ManufactureKotobaFlashcardItem[] = [];
  for (const s of targetSets) {
    const questions = getManufactureKotobaSetQuestions(groupId, s.set);
    for (const q of questions) {
      const correctIdx = getManufactureCorrectIndex(q);
      const meaningId = getManufactureOptionLabel(q.options[correctIdx]);
      cards.push({
        id: q.id,
        groupId,
        setNumber: s.set,
        number: q.number,
        headword: q.question_jp,
        furigana: q.furigana,
        meaningId,
      });
    }
  }
  return cards;
}

export function loadMasteredManufactureKotobaIds(): string[] {
  try {
    const raw = window.localStorage.getItem(MANUFACTURE_KOTOBA_MASTERED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export function toggleMasteredManufactureKotobaId(
  id: string,
  forceValue?: boolean,
): string[] {
  const current = new Set(loadMasteredManufactureKotobaIds());
  const nextVal = forceValue !== undefined ? forceValue : !current.has(id);
  if (nextVal) {
    current.add(id);
  } else {
    current.delete(id);
  }
  const next = Array.from(current);
  try {
    window.localStorage.setItem(
      MANUFACTURE_KOTOBA_MASTERED_KEY,
      JSON.stringify(next),
    );
  } catch {
    // ignore storage quota issues
  }
  return next;
}
