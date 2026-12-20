import type {
  ManufactureChapterFile,
  ManufactureChapterMeta,
  ManufactureChapterProgress,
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

export const MANUFACTURE_COVER_URL = '/images/manufacture-cover.jpg';
export const MANUFACTURE_PROGRESS_KEY = 'to_uchiha_manufacture_progress_v1';

export const MANUFACTURE_CHAPTERS: ManufactureChapterMeta[] = [
  {
    bab: 5,
    slug: 'bab-5',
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
