import type { JftSection } from './jft';

export type AppRole = 'host' | 'member';

export function toAppRole(role?: 'admin' | 'student' | null): AppRole {
  return role === 'admin' ? 'host' : 'member';
}

export type CurriculumTrack = 'irodori' | 'to-junbi';

export type CurriculumLevelId = 'A1' | 'A2-1' | 'A2-2' | 'TO';

export type CurriculumCategory =
  | 'kotoba'
  | 'bunpou'
  | 'materi'
  | 'renshuu'
  | 'to-bank'
  | 'step-pack'
  | 'bunpou-summary';

export type CurriculumBucketKey = `${CurriculumTrack}:${CurriculumLevelId}:${CurriculumCategory}`;

export const CURRICULUM_TRACKS: readonly CurriculumTrack[] = ['irodori', 'to-junbi'] as const;

export const CURRICULUM_LEVEL_IDS: readonly CurriculumLevelId[] = [
  'A1',
  'A2-1',
  'A2-2',
  'TO',
] as const;

export const CURRICULUM_CATEGORIES: readonly CurriculumCategory[] = [
  'kotoba',
  'bunpou',
  'materi',
  'renshuu',
  'to-bank',
  'step-pack',
  'bunpou-summary',
] as const;

export const TRACK_LABELS: Record<CurriculumTrack, string> = {
  irodori: 'Irodori (Kelas Bahasa Jepang)',
  'to-junbi': 'TO Junbi (Persiapan & Simulasi JFT-Basic)',
};

export const LEVEL_LABELS: Record<CurriculumLevelId, string> = {
  A1: 'Irodori 入門 (A1)',
  'A2-1': 'Irodori 初級1 (A2-1)',
  'A2-2': 'Irodori 初級2 (A2-2)',
  TO: 'TO UCHIHA (Simulasi JFT-Basic)',
};

export const CATEGORY_LABELS: Record<CurriculumCategory, string> = {
  kotoba: 'Kotoba (Kosakata)',
  bunpou: 'Bunpou (Pola Kalimat Bab)',
  materi: 'Materi (Presentasi & Pelajaran 第1課–第18課)',
  renshuu: 'Renshuu (Latihan & Drill)',
  'to-bank': 'TO Bank (Bank Soal CBT JFT)',
  'step-pack': 'Step Pack (Konfigurasi Paket Step TO)',
  'bunpou-summary': 'Rangkuman Bunpou (64 Pola JFT A2)',
};

export const VALID_LEVELS_BY_TRACK: Record<CurriculumTrack, readonly CurriculumLevelId[]> = {
  irodori: ['A1', 'A2-1', 'A2-2'],
  'to-junbi': ['TO'],
};

export const VALID_CATEGORIES_BY_TRACK: Record<CurriculumTrack, readonly CurriculumCategory[]> = {
  irodori: ['kotoba', 'bunpou', 'materi', 'renshuu'],
  'to-junbi': ['to-bank', 'step-pack', 'bunpou-summary', 'renshuu', 'kotoba'],
};

export const DEFAULT_ROUTING_BY_CATEGORY: Record<
  CurriculumCategory,
  { track: CurriculumTrack; levelId: CurriculumLevelId }
> = {
  kotoba: { track: 'irodori', levelId: 'A1' },
  bunpou: { track: 'irodori', levelId: 'A1' },
  materi: { track: 'irodori', levelId: 'A1' },
  renshuu: { track: 'irodori', levelId: 'A1' },
  'to-bank': { track: 'to-junbi', levelId: 'TO' },
  'step-pack': { track: 'to-junbi', levelId: 'TO' },
  'bunpou-summary': { track: 'to-junbi', levelId: 'TO' },
};

export const IRODORI_MIN_CHAPTER = 1;
export const IRODORI_MAX_CHAPTER = 18;

export const IRODORI_LEVEL_COVERS: Record<'A1' | 'A2-1' | 'A2-2', string> = {
  A1: '/images/irodori-a1-cover.jpg',
  'A2-1': '/images/irodori-a2-1-cover.jpg',
  'A2-2': '/images/irodori-a2-2-cover.jpg',
};

export interface CurriculumExample {
  jp: string;
  furigana?: string;
  romaji?: string;
  meaningId: string;
  audioUrl?: string;
}

export interface CurriculumBunpouMeta {
  patternNumber?: number;
  code?: string;
  groupId?: string;
  groupLabel?: string;
  formula?: string;
  nuanceCallout?: string;
}

export interface CurriculumMateriAudioTrack {
  id: string;
  trackNumber: number;
  fileName: string;
  title: string;
  audioUrl?: string;
  durationLabel?: string;
  scriptJp?: string;
  scriptId?: string;
  isPlaceholder?: boolean;
}

export interface CurriculumMateriIllustration {
  id: string;
  title: string;
  imageUrl: string;
  caption?: string;
}

export interface CurriculumMateriChokaiScript {
  id: string;
  trackNumber?: number;
  title: string;
  jp: string;
  idText?: string;
}

export interface CurriculumMateriMeta {
  slug?: string;
  lessonRefId?: string;
  storagePrefix?: string;
  presentationTitle?: string;
  slideUrl?: string;
  embedUrl?: string;
  fileName?: string;
  imageUrls?: string[];
  presentationNotes?: string;
  pdfUrl?: string;
  pdfSource?: string;
  audioZipSource?: string;
  audioCount?: number;
  imageCount?: number;
  lessonNotes?: string;
  audioTracks?: CurriculumMateriAudioTrack[];
  illustrations?: CurriculumMateriIllustration[];
  chokaiScripts?: CurriculumMateriChokaiScript[];
}

export interface CurriculumQuizMeta {
  section?: JftSection;
  points?: number;
  highlightTargets?: string[];
  options: string[];
  optionImages?: (string | null)[];
  correctIndex: number;
  optionExplanations?: string[];
  wrongReasons?: Record<string, string>;
  imageUrl?: string;
  imageCaption?: string;
  imageQualityMode?: string;
  audioScriptJp?: string;
  audioScriptId?: string;
  maxAudioPlays?: number;
}

export interface CurriculumStepPackMeta {
  subtitle?: string;
  durationMinutes: number;
  passingScore: number;
  maxScore: number;
  isCrucial?: boolean;
  questionCount?: number;
}

/**
 * Entitas kurikulum terpadu UCHIHA_KURASU.
 * Seluruh field wajib (`track`, `levelId`, `category`, `chapter`,
 * `pdfUrl`, `audioUrl`, `furigana`, `romaji`, `meaningId`, `examples`, `explanation`)
 * selalu tersedia secara konsisten di setiap bucket.
 */
export interface CurriculumItem {
  id: string;
  track: CurriculumTrack;
  levelId: CurriculumLevelId;
  category: CurriculumCategory;
  /** Nomor bab (1..18 untuk 第1課–第18課, nomor Step untuk TO, atau nomor urut pola) */
  chapter: number;
  /** Label bab seperti "第1課", "Step 1", atau "#01" */
  chapterLabel?: string;
  /** Teks utama Jepang (kosakata, pola bunpou, judul bab/materi, atau teks soal) */
  titleJp: string;
  /** Bacaan kana / furigana */
  furigana: string;
  /** Bacaan alfabet Latin (romaji) */
  romaji: string;
  /** Arti atau terjemahan Bahasa Indonesia */
  meaningId: string;
  /** URL/path file PDF asli untuk viewer/embed langsung (string kosong '' bila belum tersedia) */
  pdfUrl: string;
  /** URL/path file audio asli MP3/WAV/OGG (string kosong '' bila belum tersedia) */
  audioUrl: string;
  /** Daftar kalimat contoh beserta terjemahannya */
  examples: CurriculumExample[];
  /** Penjelasan detail, catatan nuansa, ringkasan materi, atau pembahasan soal */
  explanation: string;
  /** Urutan item dalam satu bab/step */
  sortOrder?: number;
  /** Tag pencarian opsional */
  tags?: string[];
  /** Penanda sumber data ('legacy-seed' | 'supabase-sync' | 'imported') */
  source?: 'legacy-seed' | 'supabase-sync' | 'imported';
  /** ISO timestamp pembaruan terakhir */
  updatedAt?: string;

  /** Metadata khusus kategori agar tidak ada struktur lama yang hilang */
  bunpouMeta?: CurriculumBunpouMeta;
  materiMeta?: CurriculumMateriMeta;
  quizMeta?: CurriculumQuizMeta;
  stepPackMeta?: CurriculumStepPackMeta;
}

export interface CurriculumBucket {
  key: CurriculumBucketKey;
  track: CurriculumTrack;
  levelId: CurriculumLevelId;
  category: CurriculumCategory;
  items: CurriculumItem[];
  updatedAt: string;
}

export interface CurriculumStoreSnapshot {
  version: 1;
  buckets: Partial<Record<CurriculumBucketKey, CurriculumBucket>>;
  updatedAt: string;
}

export interface CurriculumImportDefaults {
  track?: CurriculumTrack;
  levelId?: CurriculumLevelId;
  category?: CurriculumCategory;
  chapter?: number;
}

export interface CurriculumImportIssue {
  row: number;
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface CurriculumBucketRouteSummary {
  key: CurriculumBucketKey;
  track: CurriculumTrack;
  levelId: CurriculumLevelId;
  category: CurriculumCategory;
  count: number;
  chapters: number[];
}

export function makeBucketKey(
  track: CurriculumTrack,
  levelId: CurriculumLevelId,
  category: CurriculumCategory,
): CurriculumBucketKey {
  return `${track}:${levelId}:${category}`;
}

export function isValidTrackLevelCategory(
  track: CurriculumTrack,
  levelId: CurriculumLevelId,
  category: CurriculumCategory,
): { valid: boolean; reason?: string } {
  const allowedLevels = VALID_LEVELS_BY_TRACK[track];
  if (!allowedLevels.includes(levelId)) {
    return {
      valid: false,
      reason: `levelId '${levelId}' tidak sesuai dengan track '${track}' (level yang diizinkan: ${allowedLevels.join(', ')}).`,
    };
  }
  const allowedCategories = VALID_CATEGORIES_BY_TRACK[track];
  if (!allowedCategories.includes(category)) {
    return {
      valid: false,
      reason: `category '${category}' tidak sesuai dengan track '${track}' (kategori yang diizinkan: ${allowedCategories.join(', ')}).`,
    };
  }
  return { valid: true };
}
