import {
  curriculumItemToExamStep,
  curriculumItemToQuestion,
} from '../data/curriculumBuckets';
import {
  CURRICULUM_CATEGORIES,
  CURRICULUM_LEVEL_IDS,
  CURRICULUM_TRACKS,
  DEFAULT_ROUTING_BY_CATEGORY,
  IRODORI_MAX_CHAPTER,
  IRODORI_MIN_CHAPTER,
  VALID_LEVELS_BY_TRACK,
  isValidTrackLevelCategory,
  makeBucketKey,
  type CurriculumBucketKey,
  type CurriculumBucketRouteSummary,
  type CurriculumCategory,
  type CurriculumExample,
  type CurriculumImportDefaults,
  type CurriculumImportIssue,
  type CurriculumItem,
  type CurriculumLevelId,
  type CurriculumTrack,
} from '../types/curriculum';
import type { ExamStep, JftSection } from '../types/jft';
import {
  containsKanji,
  deriveFuriganaFromJapanese,
  deriveRomajiFromJapanese,
  kanaToRomaji,
} from '../utils/kanaRomaji';

export interface SupabaseQuestionImportBatch {
  stepNumber: number;
  examMetadata?: Record<string, unknown>;
  questions: Record<string, unknown>[];
}

export interface CurriculumParseResult {
  ok: boolean;
  format: 'json' | 'csv';
  totalRawRows: number;
  items: CurriculumItem[];
  routedBuckets: Partial<Record<CurriculumBucketKey, CurriculumItem[]>>;
  bucketSummary: CurriculumBucketRouteSummary[];
  errors: CurriculumImportIssue[];
  warnings: CurriculumImportIssue[];
  supabaseSync: {
    stepsToUpsert: ExamStep[];
    questionBatches: SupabaseQuestionImportBatch[];
  };
}

const VALID_JFT_SECTIONS: readonly JftSection[] = [
  'MOJI_GOI',
  'KAIWA_HYOGEN',
  'CHOKAI',
  'DOKKAI',
] as const;

function toAsciiDigits(input: string): string {
  return input.replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

function normalizeHeaderKey(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
}

function detectCsvDelimiter(text: string): ',' | ';' {
  let inQuotes = false;
  let commas = 0;
  let semicolons = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas += 1;
      else if (ch === ';') semicolons += 1;
      else if (ch === '\n' || ch === '\r') break;
    }
  }
  return semicolons > commas ? ';' : ',';
}

export function parseCurriculumCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const delimiter = detectCsvDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
      if (ch === '\r') i += 1;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }

  return rows;
}

function normalizeTrackAlias(raw: unknown): CurriculumTrack | null | 'INVALID' {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const norm = String(raw).trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (norm === 'irodori' || norm === 'kelas') return 'irodori';
  if (
    norm === 'to-junbi' ||
    norm === 'tojunbi' ||
    norm === 'to' ||
    norm === 'jft' ||
    norm === 'cbt' ||
    norm === 'to-uchiha'
  ) {
    return 'to-junbi';
  }
  return 'INVALID';
}

function normalizeLevelAlias(raw: unknown): CurriculumLevelId | null | 'INVALID' {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const ascii = toAsciiDigits(String(raw).trim());
  const norm = ascii.toUpperCase().replace(/[\s_.]+/g, '-');
  if (norm === 'A1' || norm === 'NYUMON' || ascii.includes('入門')) return 'A1';
  if (norm === 'A2-1' || norm === 'A21' || norm === 'SHOKYU-1' || ascii.includes('初級1')) {
    return 'A2-1';
  }
  if (norm === 'A2-2' || norm === 'A22' || norm === 'SHOKYU-2' || ascii.includes('初級2')) {
    return 'A2-2';
  }
  if (norm === 'TO' || norm === 'JFT' || norm === 'CBT' || norm === 'SIMULASI') return 'TO';
  return 'INVALID';
}

function normalizeCategoryAlias(raw: unknown): CurriculumCategory | null | 'INVALID' {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const norm = String(raw).trim().toLowerCase().replace(/[\s_]+/g, '-');
  if ((CURRICULUM_CATEGORIES as readonly string[]).includes(norm)) {
    return norm as CurriculumCategory;
  }
  if (norm === 'kosakata' || norm === 'vocab' || norm === 'vocabulary') return 'kotoba';
  if (norm === 'grammar' || norm === 'tatabahasa' || norm === 'tata-bahasa') return 'bunpou';
  if (norm === 'pelajaran' || norm === 'lesson' || norm === 'presentasi') return 'materi';
  if (norm === 'latihan' || norm === 'drill' || norm === 'practice') return 'renshuu';
  if (
    norm === 'tobank' ||
    norm === 'soal' ||
    norm === 'bank-soal' ||
    norm === 'question' ||
    norm === 'questions'
  ) {
    return 'to-bank';
  }
  if (norm === 'steppack' || norm === 'step' || norm === 'paket-step') return 'step-pack';
  if (norm === 'bunpousummary' || norm === 'rangkuman-bunpou' || norm === 'rangkuman') {
    return 'bunpou-summary';
  }
  return 'INVALID';
}

function normalizeJftSection(raw: unknown): JftSection {
  if (typeof raw !== 'string') return 'MOJI_GOI';
  const norm = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (norm === 'moji_goi' || norm === 'mojigoi') return 'MOJI_GOI';
  if (norm === 'kaiwa_hyogen' || norm === 'kaiwa') return 'KAIWA_HYOGEN';
  if (norm === 'choukai' || norm === 'chokai') return 'CHOKAI';
  if (norm === 'dokkai') return 'DOKKAI';
  const upper = raw.trim().toUpperCase();
  if ((VALID_JFT_SECTIONS as readonly string[]).includes(upper)) return upper as JftSection;
  return 'MOJI_GOI';
}

export function parseChapterNumber(raw: unknown, fallback?: number): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const intVal = Math.trunc(raw);
    return intVal >= 1 ? intVal : null;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const ascii = toAsciiDigits(raw.trim());
    const direct = Number(ascii);
    if (Number.isFinite(direct) && Math.trunc(direct) >= 1) {
      return Math.trunc(direct);
    }
    const match = ascii.match(/(\d+)/);
    if (match) {
      const extracted = Number(match[1]);
      if (Number.isFinite(extracted) && extracted >= 1) return Math.trunc(extracted);
    }
    return null;
  }
  if (typeof fallback === 'number' && Number.isFinite(fallback) && fallback >= 1) {
    return Math.trunc(fallback);
  }
  return null;
}

function validateAndSanitizeAudioUrl(
  raw: unknown,
  row: number,
  track: CurriculumTrack,
  errors: CurriculumImportIssue[],
): string {
  if (raw === undefined || raw === null) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  if (trimmed === 'tts-demo' || trimmed === 'tts-ja') {
    if (track === 'irodori') {
      errors.push({
        row,
        field: 'audioUrl',
        message:
          'Audio Irodori / Chōkai wajib berupa file audio asli (mp3/wav/ogg), tidak boleh diganti dengan TTS.',
        severity: 'error',
      });
      return '';
    }
    return trimmed;
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('irodori/') || trimmed.startsWith('assets/')) {
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    errors.push({
      row,
      field: 'audioUrl',
      message: `Protokol audioUrl '${parsed.protocol}' tidak didukung (gunakan https://, http://, atau path relatif /irodori/...).`,
      severity: 'error',
    });
    return '';
  } catch {
    errors.push({
      row,
      field: 'audioUrl',
      message: `Format audioUrl '${trimmed}' tidak valid.`,
      severity: 'error',
    });
    return '';
  }
}

function validateAndSanitizePdfUrl(
  raw: unknown,
  row: number,
  errors: CurriculumImportIssue[],
): string {
  if (raw === undefined || raw === null) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') || trimmed.startsWith('irodori/') || trimmed.startsWith('assets/')) {
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    errors.push({
      row,
      field: 'pdfUrl',
      message: `Protokol pdfUrl '${parsed.protocol}' tidak didukung (gunakan https://, http://, atau path statis /irodori/...).`,
      severity: 'error',
    });
    return '';
  } catch {
    errors.push({
      row,
      field: 'pdfUrl',
      message: `Format pdfUrl '${trimmed}' tidak valid (gunakan URL http/https atau path statis /irodori/...).`,
      severity: 'error',
    });
    return '';
  }
}

function parseExamplesField(
  raw: unknown,
  row: number,
  warnings: CurriculumImportIssue[],
): CurriculumExample[] {
  if (raw === undefined || raw === null || raw === '') return [];

  if (Array.isArray(raw)) {
    const list: CurriculumExample[] = [];
    raw.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') {
        warnings.push({
          row,
          field: `examples[${idx}]`,
          message: 'Item contoh kalimat diabaikan karena bukan objek valid.',
          severity: 'warning',
        });
        return;
      }
      const obj = entry as Record<string, unknown>;
      const jp = String(obj.jp ?? obj.sentenceJp ?? obj.text ?? '').trim();
      const meaningId = String(obj.meaningId ?? obj.id ?? obj.translationId ?? '').trim();
      if (!jp) return;
      const furigana =
        typeof obj.furigana === 'string' && obj.furigana.trim()
          ? obj.furigana.trim()
          : deriveFuriganaFromJapanese(jp);
      const romaji =
        typeof obj.romaji === 'string' && obj.romaji.trim()
          ? obj.romaji.trim()
          : kanaToRomaji(furigana);
      const audioUrl =
        typeof obj.audioUrl === 'string' && obj.audioUrl.trim() ? obj.audioUrl.trim() : undefined;
      list.push({
        jp,
        furigana,
        romaji,
        meaningId,
        audioUrl,
      });
    });
    return list;
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsedJson = JSON.parse(trimmed);
        return parseExamplesField(parsedJson, row, warnings);
      } catch {
        warnings.push({
          row,
          field: 'examples',
          message: 'Kolom examples diawali "[" tetapi bukan JSON array valid; diproses sebagai teks.',
          severity: 'warning',
        });
      }
    }

    // Format ringkas CSV: "Kalimat JP 1::Arti ID 1 || Kalimat JP 2::Arti ID 2"
    const segments = trimmed
      .split('||')
      .map((s) => s.trim())
      .filter(Boolean);
    return segments.map((seg) => {
      const sepIdx = seg.indexOf('::') >= 0 ? seg.indexOf('::') : seg.indexOf('|');
      const jp = (sepIdx >= 0 ? seg.slice(0, sepIdx) : seg).trim();
      const meaningId = (sepIdx >= 0 ? seg.slice(sepIdx + (seg.includes('::') ? 2 : 1)) : '').trim();
      const furigana = deriveFuriganaFromJapanese(jp);
      return {
        jp,
        furigana,
        romaji: kanaToRomaji(furigana),
        meaningId,
      };
    });
  }

  return [];
}

function getField(obj: Record<string, unknown>, ...candidates: string[]): unknown {
  for (const key of candidates) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
      return obj[key];
    }
  }
  return undefined;
}

function validateAndNormalizeEntry(
  rawObj: Record<string, unknown>,
  rowNumber: number,
  defaults: CurriculumImportDefaults,
  envelopeDefaults: CurriculumImportDefaults,
  errors: CurriculumImportIssue[],
  warnings: CurriculumImportIssue[],
): CurriculumItem | null {
  const rowErrorsStart = errors.length;

  // 1. Resolve Category
  const rawCategory = getField(rawObj, 'category', 'kategori', 'type');
  const parsedCategory = normalizeCategoryAlias(rawCategory);
  if (parsedCategory === 'INVALID') {
    errors.push({
      row: rowNumber,
      field: 'category',
      message: `Kategori '${String(rawCategory)}' tidak valid. Gunakan salah satu: ${CURRICULUM_CATEGORIES.join(', ')}.`,
      severity: 'error',
    });
    return null;
  }

  const looksLikeQuizQuestion = Boolean(
    Array.isArray(rawObj.options) ||
      rawObj.option_a !== undefined ||
      rawObj.optiona !== undefined ||
      rawObj.questionText !== undefined ||
      rawObj.promptJp !== undefined ||
      rawObj.promptjp !== undefined,
  );

  const category: CurriculumCategory =
    parsedCategory ||
    envelopeDefaults.category ||
    (looksLikeQuizQuestion && !defaults.category ? 'to-bank' : defaults.category) ||
    'to-bank';

  // 2. Resolve Level & Track with strict validation on explicit values
  const rawLevel = getField(rawObj, 'levelId', 'levelid', 'level');
  const parsedLevel = normalizeLevelAlias(rawLevel);
  if (parsedLevel === 'INVALID') {
    errors.push({
      row: rowNumber,
      field: 'levelId',
      message: `levelId '${String(rawLevel)}' tidak valid. Gunakan salah satu: ${CURRICULUM_LEVEL_IDS.join(', ')}.`,
      severity: 'error',
    });
  }

  const rawTrack = getField(rawObj, 'track', 'jalur');
  const parsedTrack = normalizeTrackAlias(rawTrack);
  if (parsedTrack === 'INVALID') {
    errors.push({
      row: rowNumber,
      field: 'track',
      message: `track '${String(rawTrack)}' tidak valid. Gunakan salah satu: ${CURRICULUM_TRACKS.join(', ')}.`,
      severity: 'error',
    });
  }

  if (parsedLevel === 'INVALID' || parsedTrack === 'INVALID' || errors.length > rowErrorsStart) {
    return null;
  }

  const categoryDefaultRoute = DEFAULT_ROUTING_BY_CATEGORY[category];
  const explicitTrack = parsedTrack || envelopeDefaults.track;
  const explicitLevel = parsedLevel || envelopeDefaults.levelId;

  let track: CurriculumTrack;
  let levelId: CurriculumLevelId;

  if (category === 'to-bank' || category === 'step-pack' || category === 'bunpou-summary') {
    // Kategori khusus TO Junbi
    if (explicitTrack && explicitTrack !== 'to-junbi') {
      errors.push({
        row: rowNumber,
        field: 'track',
        message: `Kategori '${category}' hanya dapat diarahkan ke track 'to-junbi'.`,
        severity: 'error',
      });
      return null;
    }
    if (explicitLevel && explicitLevel !== 'TO') {
      errors.push({
        row: rowNumber,
        field: 'levelId',
        message: `Kategori '${category}' hanya menerima levelId 'TO' (diterima: '${explicitLevel}').`,
        severity: 'error',
      });
      return null;
    }
    track = 'to-junbi';
    levelId = 'TO';
  } else if (category === 'materi' || category === 'bunpou') {
    // Kategori khusus kelas Irodori
    if (explicitTrack && explicitTrack !== 'irodori') {
      errors.push({
        row: rowNumber,
        field: 'track',
        message: `Kategori '${category}' hanya dapat diarahkan ke track 'irodori'.`,
        severity: 'error',
      });
      return null;
    }
    if (explicitLevel === 'TO') {
      errors.push({
        row: rowNumber,
        field: 'levelId',
        message: `Kategori '${category}' membutuhkan levelId Irodori ('A1', 'A2-1', atau 'A2-2'), bukan 'TO'.`,
        severity: 'error',
      });
      return null;
    }
    track = 'irodori';
    levelId =
      explicitLevel ||
      (defaults.levelId && defaults.levelId !== 'TO' ? defaults.levelId : 'A1');
  } else {
    // 'kotoba' atau 'renshuu' dapat masuk ke 'irodori' maupun 'to-junbi'
    if (explicitLevel) {
      levelId = explicitLevel;
      track = explicitTrack || (levelId === 'TO' ? 'to-junbi' : 'irodori');
    } else if (explicitTrack) {
      track = explicitTrack;
      const fallbackLevel =
        defaults.levelId && VALID_LEVELS_BY_TRACK[track].includes(defaults.levelId)
          ? defaults.levelId
          : VALID_LEVELS_BY_TRACK[track][0];
      levelId = fallbackLevel;
    } else {
      track = defaults.track || categoryDefaultRoute.track;
      levelId =
        defaults.levelId && VALID_LEVELS_BY_TRACK[track].includes(defaults.levelId)
          ? defaults.levelId
          : VALID_LEVELS_BY_TRACK[track][0];
    }
  }

  const routeCheck = isValidTrackLevelCategory(track, levelId, category);
  if (!routeCheck.valid) {
    errors.push({
      row: rowNumber,
      field: 'levelId',
      message: routeCheck.reason || 'Kombinasi track, levelId, dan category tidak valid.',
      severity: 'error',
    });
    return null;
  }

  // 3. Resolve & Validate Chapter / Step
  const rawChapter = getField(
    rawObj,
    'chapter',
    'kai',
    'bab',
    'stepNumber',
    'stepnumber',
    'step',
    'patternNumber',
    'number',
  );
  const chapter = parseChapterNumber(
    rawChapter,
    envelopeDefaults.chapter ?? defaults.chapter ?? 1,
  );

  if (chapter === null || chapter < 1) {
    errors.push({
      row: rowNumber,
      field: 'chapter',
      message: `Nilai chapter/step '${String(rawChapter ?? '')}' tidak valid (wajib bilangan bulat >= 1).`,
      severity: 'error',
    });
    return null;
  }

  if (
    track === 'irodori' &&
    (chapter < IRODORI_MIN_CHAPTER || chapter > IRODORI_MAX_CHAPTER)
  ) {
    errors.push({
      row: rowNumber,
      field: 'chapter',
      message: `Bab Irodori (${levelId}) wajib berada di rentang 第1課–第18課 (1..18), diterima: ${chapter}.`,
      severity: 'error',
    });
    return null;
  }

  // 4. Resolve Core Content Fields
  const rawTitleJp = getField(
    rawObj,
    'titleJp',
    'titlejp',
    'word',
    'kata',
    'kanji',
    'pattern',
    'pola',
    'promptJp',
    'promptjp',
    'questionText',
    'questiontext',
    'soaljp',
    'title',
    'judul',
  );
  const titleJp = rawTitleJp !== undefined ? String(rawTitleJp).trim() : '';

  if (!titleJp) {
    errors.push({
      row: rowNumber,
      field: 'titleJp',
      message: 'Field teks utama Jepang (titleJp / kata / pola / promptJp) wajib diisi.',
      severity: 'error',
    });
    return null;
  }

  const rawFurigana = getField(rawObj, 'furigana', 'reading', 'kana', 'yomikata', 'bacaan');
  const explicitFurigana = rawFurigana !== undefined ? String(rawFurigana).trim() : '';
  const furigana = explicitFurigana || deriveFuriganaFromJapanese(titleJp);

  if (!explicitFurigana && category === 'kotoba' && containsKanji(furigana)) {
    warnings.push({
      row: rowNumber,
      field: 'furigana',
      message: `Furigana untuk '${titleJp}' tidak diisi eksplisit dan masih memuat kanji di luar kamus otomatis.`,
      severity: 'warning',
    });
  }

  const rawRomaji = getField(rawObj, 'romaji', 'latin');
  const explicitRomaji = rawRomaji !== undefined ? String(rawRomaji).trim() : '';
  const romaji = explicitRomaji || deriveRomajiFromJapanese(titleJp, furigana);

  const rawMeaningId = getField(
    rawObj,
    'meaningId',
    'meaningid',
    'meaning',
    'arti',
    'promptId',
    'promptid',
    'soalid',
    'titleId',
    'titleid',
    'subtitle',
  );
  let meaningId = rawMeaningId !== undefined ? String(rawMeaningId).trim() : '';

  if (
    !meaningId &&
    (category === 'kotoba' || category === 'bunpou' || category === 'bunpou-summary')
  ) {
    errors.push({
      row: rowNumber,
      field: 'meaningId',
      message: `Field 'meaningId' (arti Bahasa Indonesia) wajib diisi untuk kategori '${category}'.`,
      severity: 'error',
    });
    return null;
  }

  const mediaObj =
    rawObj.media && typeof rawObj.media === 'object'
      ? (rawObj.media as Record<string, unknown>)
      : null;
  const rawPdf = getField(rawObj, 'pdfUrl', 'pdfurl') ?? mediaObj?.pdfUrl;
  const pdfUrl = validateAndSanitizePdfUrl(rawPdf, rowNumber, errors);
  const rawAudio = getField(rawObj, 'audioUrl', 'audiourl', 'audio') ?? mediaObj?.audioUrl;
  const audioUrl = validateAndSanitizeAudioUrl(rawAudio, rowNumber, track, errors);

  const rawExamples = getField(rawObj, 'examples', 'contoh');
  const examples = parseExamplesField(rawExamples, rowNumber, warnings);

  const evalObj =
    rawObj.evaluation && typeof rawObj.evaluation === 'object'
      ? (rawObj.evaluation as Record<string, unknown>)
      : null;
  const rawExplanation =
    getField(
      rawObj,
      'explanation',
      'penjelasan',
      'pengertian',
      'summary',
      'ringkasan',
      'notes',
      'catatan',
    ) ?? evalObj?.correctExplanation;
  let explanation = rawExplanation !== undefined ? String(rawExplanation).trim() : '';

  if (!explanation && (category === 'bunpou' || category === 'bunpou-summary')) {
    errors.push({
      row: rowNumber,
      field: 'explanation',
      message: `Field 'explanation' (pengertian/cara pakai) wajib diisi untuk kategori '${category}'.`,
      severity: 'error',
    });
  }

  // 5. Category-Specific Validation & Metadata Extraction
  const providedIdRaw = getField(rawObj, 'id', 'code');
  const defaultIdPrefix = `${track}-${levelId.toLowerCase()}-${category}-ch${String(chapter).padStart(2, '0')}`;
  const id =
    providedIdRaw !== undefined && String(providedIdRaw).trim()
      ? String(providedIdRaw).trim()
      : `${defaultIdPrefix}-${rowNumber}-${Math.random().toString(36).slice(2, 7)}`;

  const chapterLabel =
    track === 'irodori'
      ? `第${chapter}課`
      : category === 'bunpou-summary'
        ? `#${String(chapter).padStart(2, '0')}`
        : `Step ${chapter}`;

  const item: CurriculumItem = {
    id,
    track,
    levelId,
    category,
    chapter,
    chapterLabel,
    titleJp,
    furigana,
    romaji,
    meaningId,
    pdfUrl,
    audioUrl,
    examples,
    explanation,
    sortOrder: rowNumber,
    source: 'imported',
    updatedAt: new Date().toISOString(),
  };

  if (category === 'bunpou' || category === 'bunpou-summary') {
    const formula = String(getField(rawObj, 'formula', 'rumus') ?? '').trim();
    const groupId = String(getField(rawObj, 'groupId', 'groupid', 'kelompok') ?? '').trim();
    const nuanceCallout = String(getField(rawObj, 'nuanceCallout', 'nuansa') ?? '').trim();
    item.bunpouMeta = {
      patternNumber: chapter,
      code: String(chapter).padStart(2, '0'),
      groupId: groupId || undefined,
      formula: formula || undefined,
      nuanceCallout: nuanceCallout || undefined,
    };
  }

  if (category === 'materi') {
    const padded = String(chapter).padStart(2, '0');
    const slideUrl = String(getField(rawObj, 'slideUrl', 'slideurl') ?? '').trim() || undefined;
    const embedUrl = String(getField(rawObj, 'embedUrl', 'embedurl') ?? '').trim() || undefined;
    const pdfSource = String(getField(rawObj, 'pdfSource', 'pdfsource', 'pdf') ?? '').trim() || undefined;
    const audioZipSource =
      String(getField(rawObj, 'audioZipSource', 'audiozipsource', 'audiozip') ?? '').trim() ||
      undefined;
    const presentationNotes =
      String(getField(rawObj, 'presentationNotes', 'presentationnotes') ?? '').trim() || undefined;
    const lessonNotes =
      String(getField(rawObj, 'lessonNotes', 'lessonnotes') ?? '').trim() || undefined;

    if (!meaningId) item.meaningId = `Materi 第${chapter}課 (${levelId})`;
    if (!explanation) item.explanation = `Materi pelajaran & presentasi 第${chapter}課 (${levelId}).`;

    item.materiMeta = {
      slug: `kai-${padded}`,
      lessonRefId: `${levelId.toLowerCase()}-kai-${padded}`,
      storagePrefix: `irodori/${levelId.toLowerCase()}/kai-${padded}`,
      presentationTitle:
        String(getField(rawObj, 'presentationTitle', 'presentationtitle') ?? '').trim() ||
        `Materi Presentasi — 第${chapter}課`,
      slideUrl,
      embedUrl,
      pdfUrl: pdfUrl || undefined,
      pdfSource,
      audioZipSource,
      presentationNotes,
      lessonNotes,
      audioCount: Number(getField(rawObj, 'audioCount', 'audiocount')) || undefined,
      imageCount: Number(getField(rawObj, 'imageCount', 'imagecount')) || undefined,
    };
  }

  if (category === 'step-pack') {
    const durationMinutes = Number(getField(rawObj, 'durationMinutes', 'durationminutes', 'durasi') ?? 60);
    const passingScore = Number(getField(rawObj, 'passingScore', 'passingscore', 'kkm') ?? 220);
    const maxScore = Number(getField(rawObj, 'maxScore', 'maxscore') ?? 250);

    if (!Number.isFinite(durationMinutes) || durationMinutes < 5 || durationMinutes > 180) {
      errors.push({
        row: rowNumber,
        field: 'durationMinutes',
        message: 'durationMinutes wajib bernilai antara 5 sampai 180 menit.',
        severity: 'error',
      });
    }
    if (!Number.isFinite(passingScore) || passingScore < 1) {
      errors.push({
        row: rowNumber,
        field: 'passingScore',
        message: 'passingScore (KKM) wajib bernilai >= 1.',
        severity: 'error',
      });
    }
    if (!Number.isFinite(maxScore) || maxScore < passingScore) {
      errors.push({
        row: rowNumber,
        field: 'maxScore',
        message: 'maxScore wajib >= passingScore.',
        severity: 'error',
      });
    }

    if (!meaningId) {
      item.meaningId = `Paket Step ${chapter} (${durationMinutes} menit · KKM ${passingScore}/${maxScore})`;
    }
    if (!explanation) {
      item.explanation = item.meaningId;
    }

    item.stepPackMeta = {
      subtitle: meaningId || undefined,
      durationMinutes,
      passingScore,
      maxScore,
      isCrucial: Boolean(getField(rawObj, 'isCrucial', 'iscrucial')),
    };
  }

  if (category === 'to-bank' || (category === 'renshuu' && looksLikeQuizQuestion)) {
    const keyOrder = ['A', 'B', 'C', 'D'] as const;
    const keyMap: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
    let options: string[] = [];
    let optionImages: (string | null)[] | undefined;

    if (Array.isArray(rawObj.options)) {
      if (
        rawObj.options.length >= 2 &&
        rawObj.options.length <= 4 &&
        typeof rawObj.options[0] === 'object' &&
        rawObj.options[0] !== null &&
        ('text' in (rawObj.options[0] as object) || 'imageUrl' in (rawObj.options[0] as object))
      ) {
        const byKey = new Map<string, { text: string; imageUrl: string | null }>();
        (rawObj.options as Array<Record<string, unknown>>).forEach((opt, optIdx) => {
          const k =
            typeof opt.key === 'string' && opt.key.trim()
              ? opt.key.trim().toUpperCase()
              : keyOrder[optIdx];
          byKey.set(k, {
            text: String(opt.text ?? '').trim(),
            imageUrl: typeof opt.imageUrl === 'string' && opt.imageUrl.trim() ? opt.imageUrl.trim() : null,
          });
        });
        const keysUsed = keyOrder.slice(0, rawObj.options.length);
        options = keysUsed.map((k) => byKey.get(k)?.text || '');
        const imgs = keysUsed.map((k) => byKey.get(k)?.imageUrl ?? null);
        if (imgs.some(Boolean)) optionImages = imgs;
      } else {
        options = (rawObj.options as unknown[]).map((o) => String(o ?? '').trim());
      }
    } else {
      const optA = String(getField(rawObj, 'option_a', 'optiona', 'a') ?? '').trim();
      const optB = String(getField(rawObj, 'option_b', 'optionb', 'b') ?? '').trim();
      const optC = String(getField(rawObj, 'option_c', 'optionc', 'c') ?? '').trim();
      const optD = String(getField(rawObj, 'option_d', 'optiond', 'd') ?? '').trim();
      options = [optA, optB, optC, optD].filter((val, idx) => idx < 2 || val.length > 0);
    }

    if (
      options.length < 2 ||
      options.length > 4 ||
      options.some((opt, idx) => !opt && !optionImages?.[idx])
    ) {
      errors.push({
        row: rowNumber,
        field: 'options',
        message: 'Soal pilihan ganda wajib memiliki 2 s.d. 4 opsi jawaban yang tidak kosong.',
        severity: 'error',
      });
    }

    const rawCorrect = getField(
      rawObj,
      'correctIndex',
      'correctindex',
      'correctAnswer',
      'correctanswer',
      'kunci',
    );
    let correctIndex = Number.NaN;
    if (typeof rawCorrect === 'number' && Number.isInteger(rawCorrect)) {
      correctIndex = rawCorrect;
    } else if (typeof rawCorrect === 'string' && rawCorrect.trim()) {
      const upper = rawCorrect.trim().toUpperCase();
      if (upper in keyMap) {
        correctIndex = keyMap[upper];
      } else if (!Number.isNaN(Number(upper))) {
        correctIndex = Number(upper);
      }
    }

    if (Number.isNaN(correctIndex) || correctIndex < 0 || correctIndex >= Math.max(2, options.length)) {
      errors.push({
        row: rowNumber,
        field: 'correctIndex',
        message: `Kunci jawaban '${String(rawCorrect ?? '')}' tidak valid (gunakan angka 0..${Math.max(1, options.length - 1)} atau huruf A..D).`,
        severity: 'error',
      });
    }

    const section = normalizeJftSection(getField(rawObj, 'section', 'seksi'));
    const rawHighlight = getField(rawObj, 'highlightTargets', 'highlighttargets');
    const highlightTargets = Array.isArray(rawHighlight)
      ? rawHighlight.map((x) => String(x ?? '').trim()).filter(Boolean)
      : typeof rawHighlight === 'string' && rawHighlight.trim()
        ? rawHighlight
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
        : undefined;

    const wrongReasons: Record<string, string> = {};
    const wrSource = evalObj?.wrongReasons ?? rawObj.wrongReasons;
    if (wrSource && typeof wrSource === 'object') {
      for (const [k, val] of Object.entries(wrSource as Record<string, unknown>)) {
        if (typeof val === 'string' && val.trim()) {
          wrongReasons[k.trim().toUpperCase()] = val.trim();
        }
      }
    }

    const imageUrlRaw = getField(rawObj, 'imageUrl', 'imageurl') ?? mediaObj?.imageUrl;
    const imageUrl =
      typeof imageUrlRaw === 'string' && imageUrlRaw.trim() ? imageUrlRaw.trim() : undefined;
    const audioScriptJpRaw = getField(rawObj, 'audioScriptJp', 'audioscriptjp');
    const audioScriptJp =
      typeof audioScriptJpRaw === 'string' && audioScriptJpRaw.trim()
        ? audioScriptJpRaw.trim()
        : undefined;

    if (!item.explanation && !Number.isNaN(correctIndex)) {
      item.explanation = `Jawaban yang tepat adalah pilihan ${keyOrder[correctIndex] || 'A'}.`;
    }
    if (!item.meaningId && !Number.isNaN(correctIndex) && options[correctIndex]) {
      item.meaningId = `Kunci: ${options[correctIndex]}`;
    }

    item.quizMeta = {
      section,
      points: Number(rawObj.points) > 0 ? Number(rawObj.points) : undefined,
      highlightTargets: highlightTargets && highlightTargets.length > 0 ? highlightTargets : undefined,
      options,
      optionImages,
      correctIndex: Number.isNaN(correctIndex) ? 0 : correctIndex,
      wrongReasons: Object.keys(wrongReasons).length > 0 ? wrongReasons : undefined,
      imageUrl,
      imageQualityMode:
        typeof mediaObj?.imageQualityMode === 'string' ? mediaObj.imageQualityMode : undefined,
      audioScriptJp,
      maxAudioPlays:
        Number(mediaObj?.maxAudioPlays ?? rawObj.maxAudioPlays) > 0
          ? Number(mediaObj?.maxAudioPlays ?? rawObj.maxAudioPlays)
          : undefined,
    };
  } else {
    if (!item.meaningId) item.meaningId = titleJp;
    if (!item.explanation) item.explanation = item.meaningId;
  }

  if (errors.length > rowErrorsStart) {
    return null;
  }

  return item;
}

/**
 * Mem-parse dan memvalidasi input teks JSON maupun CSV kurikulum UCHIHA_KURASU,
 * lalu mengelompokkan item valid ke masing-masing bucket `track:levelId:category`
 * serta menyiapkan batch sinkronisasi Supabase untuk `to-bank` dan `step-pack`.
 */
export function parseAndValidateCurriculumImport(
  rawText: string,
  defaults: CurriculumImportDefaults = {},
): CurriculumParseResult {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  const errors: CurriculumImportIssue[] = [];
  const warnings: CurriculumImportIssue[] = [];

  if (!trimmed) {
    return {
      ok: false,
      format: 'json',
      totalRawRows: 0,
      items: [],
      routedBuckets: {},
      bucketSummary: [],
      errors: [
        {
          row: 0,
          field: 'input',
          message: 'Data impor kosong. Tempel atau unggah file JSON/CSV terlebih dahulu.',
          severity: 'error',
        },
      ],
      warnings: [],
      supabaseSync: { stepsToUpsert: [], questionBatches: [] },
    };
  }

  const isJson = trimmed.startsWith('{') || trimmed.startsWith('[');
  const format: 'json' | 'csv' = isJson ? 'json' : 'csv';
  const rawEntries: Array<{ rowNumber: number; obj: Record<string, unknown> }> = [];
  let envelopeDefaults: CurriculumImportDefaults = {};
  let legacyExamMetadata: Record<string, unknown> | undefined;

  if (isJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      return {
        ok: false,
        format: 'json',
        totalRawRows: 0,
        items: [],
        routedBuckets: {},
        bucketSummary: [],
        errors: [
          {
            row: 1,
            field: 'json',
            message: `Sintaks JSON tidak valid: ${err instanceof Error ? err.message : 'Gagal membaca JSON'}.`,
            severity: 'error',
          },
        ],
        warnings: [],
        supabaseSync: { stepsToUpsert: [], questionBatches: [] },
      };
    }

    if (Array.isArray(parsed)) {
      parsed.forEach((entry, idx) => {
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          rawEntries.push({ rowNumber: idx + 1, obj: entry as Record<string, unknown> });
        } else {
          errors.push({
            row: idx + 1,
            field: 'item',
            message: 'Elemen array JSON harus berupa objek.',
            severity: 'error',
          });
        }
      });
    } else if (parsed && typeof parsed === 'object') {
      const root = parsed as Record<string, unknown>;

      // Envelope kurikulum baru: { track?, levelId?, category?, chapter?, items: [...] }
      const envTrack = normalizeTrackAlias(root.track);
      const envLevel = normalizeLevelAlias(root.levelId ?? root.level);
      const envCat = normalizeCategoryAlias(root.category);
      const envChap = parseChapterNumber(root.chapter ?? root.kai ?? root.step);

      if (envTrack === 'INVALID') {
        errors.push({
          row: 0,
          field: 'track',
          message: `Root track '${String(root.track)}' tidak valid.`,
          severity: 'error',
        });
      }
      if (envLevel === 'INVALID') {
        errors.push({
          row: 0,
          field: 'levelId',
          message: `Root levelId '${String(root.levelId ?? root.level)}' tidak valid.`,
          severity: 'error',
        });
      }
      if (envCat === 'INVALID') {
        errors.push({
          row: 0,
          field: 'category',
          message: `Root category '${String(root.category)}' tidak valid.`,
          severity: 'error',
        });
      }

      envelopeDefaults = {
        track: envTrack && envTrack !== 'INVALID' ? envTrack : undefined,
        levelId: envLevel && envLevel !== 'INVALID' ? envLevel : undefined,
        category: envCat && envCat !== 'INVALID' ? envCat : undefined,
        chapter: envChap ?? undefined,
      };

      if (root.examMetadata && typeof root.examMetadata === 'object') {
        legacyExamMetadata = root.examMetadata as Record<string, unknown>;
        const metaStep = parseChapterNumber(legacyExamMetadata.step, defaults.chapter ?? 1) || 1;
        envelopeDefaults = {
          track: 'to-junbi',
          levelId: 'TO',
          category: 'to-bank',
          chapter: metaStep,
        };
      }

      if (Array.isArray(root.items)) {
        root.items.forEach((entry, idx) => {
          if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
            rawEntries.push({ rowNumber: idx + 1, obj: entry as Record<string, unknown> });
          } else {
            errors.push({
              row: idx + 1,
              field: 'items',
              message: 'Elemen di dalam items[] harus berupa objek.',
              severity: 'error',
            });
          }
        });
      } else if (Array.isArray(root.questions)) {
        root.questions.forEach((entry, idx) => {
          if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
            rawEntries.push({ rowNumber: idx + 1, obj: entry as Record<string, unknown> });
          } else {
            errors.push({
              row: idx + 1,
              field: 'questions',
              message: 'Elemen di dalam questions[] harus berupa objek.',
              severity: 'error',
            });
          }
        });
      } else {
        rawEntries.push({ rowNumber: 1, obj: root });
      }
    }
  } else {
    const rows = parseCurriculumCsvRows(trimmed);
    if (rows.length < 2) {
      return {
        ok: false,
        format: 'csv',
        totalRawRows: rows.length,
        items: [],
        routedBuckets: {},
        bucketSummary: [],
        errors: [
          {
            row: 1,
            field: 'csv',
            message: 'File CSV wajib memiliki baris header dan minimal 1 baris data.',
            severity: 'error',
          },
        ],
        warnings: [],
        supabaseSync: { stepsToUpsert: [], questionBatches: [] },
      };
    }

    const headers = rows[0].map((h) => normalizeHeaderKey(h));
    for (let r = 1; r < rows.length; r += 1) {
      const cols = rows[r];
      const obj: Record<string, unknown> = {};
      headers.forEach((hKey, cIdx) => {
        if (!hKey) return;
        const cellVal = cols[cIdx];
        if (cellVal !== undefined && cellVal !== '') {
          obj[hKey] = cellVal;
        }
      });
      rawEntries.push({ rowNumber: r + 1, obj });
    }
  }

  const validItems: CurriculumItem[] = [];

  // Jika JSON legacy memiliki examMetadata, konversi juga ke item `step-pack`
  if (legacyExamMetadata && errors.length === 0) {
    const stepPackCandidate = validateAndNormalizeEntry(
      {
        track: 'to-junbi',
        levelId: 'TO',
        category: 'step-pack',
        chapter: legacyExamMetadata.step ?? defaults.chapter ?? 1,
        titleJp:
          legacyExamMetadata.title ||
          `Simulasi JFT-Basic - Step ${String(legacyExamMetadata.step ?? defaults.chapter ?? 1)}`,
        meaningId: legacyExamMetadata.author
          ? `Diunggah oleh ${String(legacyExamMetadata.author)}`
          : undefined,
        durationMinutes: legacyExamMetadata.durationMinutes ?? 60,
        passingScore: legacyExamMetadata.passingScore ?? 220,
        maxScore: legacyExamMetadata.maxScore ?? 250,
      },
      0,
      defaults,
      {},
      errors,
      warnings,
    );
    if (stepPackCandidate) {
      validItems.push(stepPackCandidate);
    }
  }

  for (const entry of rawEntries) {
    const built = validateAndNormalizeEntry(
      entry.obj,
      entry.rowNumber,
      defaults,
      envelopeDefaults,
      errors,
      warnings,
    );
    if (built) {
      validItems.push(built);
    }
  }

  const routedBuckets: Partial<Record<CurriculumBucketKey, CurriculumItem[]>> = {};
  const chaptersByBucket = new Map<CurriculumBucketKey, Set<number>>();

  for (const item of validItems) {
    const key = makeBucketKey(item.track, item.levelId, item.category);
    const arr = routedBuckets[key] || [];
    arr.push(item);
    routedBuckets[key] = arr;

    const chapSet = chaptersByBucket.get(key) || new Set<number>();
    chapSet.add(item.chapter);
    chaptersByBucket.set(key, chapSet);
  }

  const bucketSummary: CurriculumBucketRouteSummary[] = Object.entries(routedBuckets).map(
    ([rawKey, bucketItems]) => {
      const key = rawKey as CurriculumBucketKey;
      const [track, levelId, category] = key.split(':') as [
        CurriculumTrack,
        CurriculumLevelId,
        CurriculumCategory,
      ];
      const chapters = Array.from(chaptersByBucket.get(key) || []).sort((a, b) => a - b);
      return {
        key,
        track,
        levelId,
        category,
        count: bucketItems?.length || 0,
        chapters,
      };
    },
  );

  // Siapkan payload sinkronisasi Supabase untuk `step-pack` & `to-bank`
  const stepsToUpsert: ExamStep[] = [];
  for (const spItem of routedBuckets['to-junbi:TO:step-pack'] || []) {
    // Jangan duplikasi upsertStep bila sudah tercakup dalam legacyExamMetadata batch
    if (!legacyExamMetadata) {
      stepsToUpsert.push(curriculumItemToExamStep(spItem));
    }
  }

  const questionsByStep = new Map<number, Record<string, unknown>[]>();
  for (const qItem of routedBuckets['to-junbi:TO:to-bank'] || []) {
    const q = curriculumItemToQuestion(qItem);
    if (!q) continue;
    const list = questionsByStep.get(q.stepNumber) || [];
    list.push({
      id: q.id,
      stepNumber: q.stepNumber,
      section: q.section,
      points: q.points,
      promptJp: q.promptJp,
      promptId: q.promptId,
      highlightTargets: q.highlightTargets,
      options: q.options,
      optionImages: q.optionImages,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      wrongReasons: q.wrongReasons,
      imageUrl: q.imageUrl,
      imageQualityMode: q.imageQualityMode,
      audioUrl: q.audioUrl,
      audioScriptJp: q.audioScriptJp,
      maxAudioPlays: q.maxAudioPlays,
    });
    questionsByStep.set(q.stepNumber, list);
  }

  const questionBatches: SupabaseQuestionImportBatch[] = Array.from(
    questionsByStep.entries(),
  ).map(([stepNumber, questions]) => ({
    stepNumber,
    examMetadata:
      legacyExamMetadata &&
      (Number(legacyExamMetadata.step) === stepNumber || questionsByStep.size === 1)
        ? legacyExamMetadata
        : undefined,
    questions,
  }));

  return {
    ok: errors.length === 0 && validItems.length > 0,
    format,
    totalRawRows: rawEntries.length,
    items: validItems,
    routedBuckets,
    bucketSummary,
    errors,
    warnings,
    supabaseSync: {
      stepsToUpsert,
      questionBatches,
    },
  };
}

/**
 * Menghasilkan template unduhan JSON atau CSV sesuai target `(track, levelId, category, chapter)`.
 */
export function buildCurriculumImportTemplate(
  target: Required<CurriculumImportDefaults>,
  format: 'json' | 'csv',
): { filename: string; content: string } {
  const { track, levelId, category, chapter } = target;
  const safeSlug = `${track}_${levelId.toLowerCase()}_${category}_ch${chapter}`;

  if (category === 'to-bank') {
    if (format === 'json') {
      return {
        filename: `template_${safeSlug}.json`,
        content: JSON.stringify(
          {
            track: 'to-junbi',
            levelId: 'TO',
            category: 'to-bank',
            chapter,
            examMetadata: {
              appName: 'TO UCHIHA',
              step: chapter,
              title: `Simulasi JFT-Basic - Step ${chapter}`,
              durationMinutes: 60,
              maxScore: 250,
              passingScore: 220,
              author: 'Anggi Sensei',
            },
            items: [
              {
                id: `JFT-S${chapter}-001`,
                track: 'to-junbi',
                levelId: 'TO',
                category: 'to-bank',
                chapter,
                section: 'MOJI_GOI',
                points: 5,
                titleJp:
                  'あしたの かいぎは 9じから はじまります。\n「はじまります」の かんじは どれですか。',
                furigana:
                  'あしたの かいぎは 9じから はじまります。「はじまります」の かんじは どれですか。',
                romaji:
                  'ashita no kaigi wa 9-ji kara hajimarimasu. "hajimarimasu" no kanji wa dore desu ka.',
                meaningId: 'Kanji yang tepat untuk "hajimarimasu" (mulai)',
                pdfUrl: '',
                audioUrl: '',
                examples: [
                  {
                    jp: 'じゅぎょうは 8じに 始まります。',
                    furigana: 'じゅぎょうは 8じに はじまります。',
                    romaji: 'jugyou wa 8-ji ni hajimarimasu.',
                    meaningId: 'Kelas dimulai pukul 8.',
                  },
                ],
                options: ['始まります', '終まります', '働きます', '起きます'],
                correctIndex: 0,
                explanation:
                  "Kanji 「始」 (はじまる) berarti 'mulai', sesuai konteks rapat dimulai pukul 9.",
              },
            ],
          },
          null,
          2,
        ),
      };
    }

    return {
      filename: `template_${safeSlug}.csv`,
      content: [
        'track,levelId,category,chapter,section,titleJp,furigana,romaji,meaningId,highlightTargets,option_a,option_b,option_c,option_d,correctIndex,explanation,audioUrl,examples',
        `to-junbi,TO,to-bank,${chapter},MOJI_GOI,"あした ともだちと 映画を 見に行きます。","あした ともだちと えいがを みにいきます。","ashita tomodachi to eiga o mi ni ikimasu.","Bacaan kanji 映画 (film)","映画","えいが","えいか","びょういん","しゃしん",0,"Kanji 「映画」 dibaca えいが (eiga) yang artinya film.",,"週末に映画を見ます。::Akhir pekan menonton film."`,
      ].join('\n'),
    };
  }

  if (category === 'kotoba') {
    if (format === 'json') {
      return {
        filename: `template_${safeSlug}.json`,
        content: JSON.stringify(
          {
            track,
            levelId,
            category: 'kotoba',
            chapter,
            items: [
              {
                track,
                levelId,
                category: 'kotoba',
                chapter,
                titleJp: 'おはようございます',
                furigana: 'おはようございます',
                romaji: 'ohayou gozaimasu',
                meaningId: 'Selamat pagi (sopan)',
                pdfUrl: '',
                audioUrl: `/irodori/${levelId.toLowerCase()}/kai-${String(chapter).padStart(2, '0')}/X_L01_01.mp3`,
                examples: [
                  {
                    jp: 'おはようございます。きょうも よろしくおねがいします。',
                    furigana: 'おはようございます。きょうも よろしくおねがいします。',
                    romaji: 'ohayou gozaimasu. kyou mo yoroshiku onegaishimasu.',
                    meaningId: 'Selamat pagi. Mohon bantuannya hari ini juga.',
                  },
                ],
                explanation: 'Salam pagi sopan di tempat kerja maupun kelas.',
              },
            ],
          },
          null,
          2,
        ),
      };
    }

    return {
      filename: `template_${safeSlug}.csv`,
      content: [
        'track,levelId,category,chapter,titleJp,furigana,romaji,meaningId,audioUrl,examples,explanation',
        `${track},${levelId},kotoba,${chapter},"おはようございます","おはようございます","ohayou gozaimasu","Selamat pagi (sopan)","/irodori/${levelId.toLowerCase()}/kai-${String(chapter).padStart(2, '0')}/X_L01_01.mp3","おはようございます。きょうも よろしくおねがいします。::Selamat pagi. Mohon bantuannya hari ini juga.","Salam pagi sopan di tempat kerja maupun kelas."`,
      ].join('\n'),
    };
  }

  if (category === 'bunpou' || category === 'bunpou-summary') {
    if (format === 'json') {
      return {
        filename: `template_${safeSlug}.json`,
        content: JSON.stringify(
          {
            track,
            levelId,
            category,
            chapter,
            items: [
              {
                track,
                levelId,
                category,
                chapter,
                titleJp: '〜てください',
                furigana: '〜てください',
                romaji: '~te kudasai',
                formula: 'Kata Kerja Bentuk て + ください',
                meaningId: 'Tolong lakukan...',
                pdfUrl: '',
                audioUrl: '',
                examples: [
                  {
                    jp: 'ここを よんでください。',
                    furigana: 'ここを よんでください。',
                    romaji: 'koko o yonde kudasai.',
                    meaningId: 'Tolong baca bagian ini.',
                  },
                ],
                explanation: 'Meminta lawan bicara melakukan suatu tindakan secara sopan.',
              },
            ],
          },
          null,
          2,
        ),
      };
    }

    return {
      filename: `template_${safeSlug}.csv`,
      content: [
        'track,levelId,category,chapter,titleJp,furigana,romaji,formula,meaningId,audioUrl,examples,explanation',
        `${track},${levelId},${category},${chapter},"〜てください","〜てください","~te kudasai","KK Bentuk て + ください","Tolong lakukan...","","ここを よんでください。::Tolong baca bagian ini.","Meminta lawan bicara melakukan tindakan secara sopan."`,
      ].join('\n'),
    };
  }

  // Generic template for `materi`, `renshuu`, `step-pack`
  if (format === 'json') {
    return {
      filename: `template_${safeSlug}.json`,
      content: JSON.stringify(
        {
          track,
          levelId,
          category,
          chapter,
          items: [
            {
              track,
              levelId,
              category,
              chapter,
              titleJp:
                track === 'irodori' ? `第${chapter}課: おはようございます` : `Step ${chapter}`,
              furigana:
                track === 'irodori' ? 'だいいっか おはようございます' : `Step ${chapter}`,
              romaji: track === 'irodori' ? 'dai-ikka ohayou gozaimasu' : `Step ${chapter}`,
              meaningId:
                track === 'irodori'
                  ? 'Salam di sekitar kita'
                  : `Paket Latihan Step ${chapter}`,
              pdfUrl:
                category === 'materi' && track === 'irodori'
                  ? `/irodori/${levelId.toLowerCase()}/kai-${String(chapter).padStart(2, '0')}/Bab_${chapter}.pdf`
                  : '',
              audioUrl: '',
              examples: [
                {
                  jp: 'おはようございます。',
                  furigana: 'おはようございます。',
                  romaji: 'ohayou gozaimasu.',
                  meaningId: 'Selamat pagi.',
                },
              ],
              explanation: 'Ringkasan materi, catatan mengajar, atau petunjuk latihan.',
            },
          ],
        },
        null,
        2,
      ),
    };
  }

  return {
    filename: `template_${safeSlug}.csv`,
    content: [
      'track,levelId,category,chapter,titleJp,furigana,romaji,meaningId,pdfUrl,audioUrl,examples,explanation',
      `${track},${levelId},${category},${chapter},"第${chapter}課","だい${chapter}か","dai-${chapter}-ka","Judul / Ringkasan Bab","/irodori/${levelId.toLowerCase()}/kai-${String(chapter).padStart(2, '0')}/Bab_${chapter}.pdf","","おはようございます。::Selamat pagi.","Catatan atau penjelasan materi."`,
    ].join('\n'),
  };
}
