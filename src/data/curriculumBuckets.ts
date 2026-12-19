import {
  CURRICULUM_CATEGORIES,
  CURRICULUM_LEVEL_IDS,
  CURRICULUM_TRACKS,
  IRODORI_MAX_CHAPTER,
  IRODORI_MIN_CHAPTER,
  VALID_CATEGORIES_BY_TRACK,
  VALID_LEVELS_BY_TRACK,
  makeBucketKey,
  type CurriculumBucket,
  type CurriculumBucketKey,
  type CurriculumCategory,
  type CurriculumExample,
  type CurriculumItem,
  type CurriculumLevelId,
  type CurriculumStoreSnapshot,
  type CurriculumTrack,
} from '../types/curriculum';
import type { ExamStep, Question } from '../types/jft';
import { PATTERN_ROMAJI } from '../utils/bunpouReading';
import {
  deriveFuriganaFromJapanese,
  deriveRomajiFromJapanese,
  kanaToRomaji,
} from '../utils/kanaRomaji';
import {
  loadIrodoriA1Chapters,
  saveIrodoriA1Chapters,
  type IrodoriChapter,
} from './irodoriA1Curriculum';
import { BUNPOU_PATTERNS, type BunpouPattern } from './rangkumanBunpouData';

export const CURRICULUM_STORAGE_KEY = 'to_uchiha_curriculum_buckets_v1';
export const IRODORI_PROGRESS_STORAGE_KEY = 'to_uchiha_irodori_progress_v1';
export const CURRICULUM_UPDATED_EVENT = 'to-uchiha-curriculum-updated';

export type IrodoriTrackLevelId = 'A1' | 'A2-1' | 'A2-2';

export interface CategoryProgressStat {
  completed: number;
  total: number;
  percent: number;
}

export interface IrodoriLevelProgressSummary {
  levelId: IrodoriTrackLevelId;
  kotoba: CategoryProgressStat;
  bunpou: CategoryProgressStat;
  materi: CategoryProgressStat;
  renshuu: CategoryProgressStat;
  totalCompleted: number;
  totalItems: number;
  overallPercent: number;
}

const CRUCIAL_STEP_MIN = 25;
const CRUCIAL_STEP_MAX = 34;

/**
 * 24 ekspresi kosakata & instruksi kelas Bab 1 (第1課: おはようございます)
 * diadaptasi dari Track 01–24 pada `irodoriA1Curriculum.ts` tanpa menghapus seed aslinya.
 */
const A1_KAI01_KOTOBA_SEED: Array<{
  trackNum: number;
  jp: string;
  furigana: string;
  romaji: string;
  meaningId: string;
  explanation: string;
  exampleJp: string;
  exampleId: string;
}> = [
  {
    trackNum: 1,
    jp: 'おはようございます',
    furigana: 'おはようございます',
    romaji: 'ohayou gozaimasu',
    meaningId: 'Selamat pagi (sopan)',
    explanation: 'Salam pagi standar di tempat kerja, sekolah, atau kepada orang yang dihormati.',
    exampleJp: 'おはようございます。きょうも よろしくおねがいします。',
    exampleId: 'Selamat pagi. Mohon bantuannya hari ini juga.',
  },
  {
    trackNum: 2,
    jp: 'こんにちは',
    furigana: 'こんにちは',
    romaji: 'konnichiwa',
    meaningId: 'Selamat siang / Halo',
    explanation: 'Salam sapaan umum dari menjelang siang hingga sore hari.',
    exampleJp: 'こんにちは。いい てんきですね。',
    exampleId: 'Selamat siang. Cuacanya cerah ya.',
  },
  {
    trackNum: 3,
    jp: 'こんばんは',
    furigana: 'こんばんは',
    romaji: 'konbanwa',
    meaningId: 'Selamat malam (saat bertemu)',
    explanation: 'Salam sapaan ketika bertemu seseorang pada malam hari.',
    exampleJp: 'こんばんは。おつかれさまです。',
    exampleId: 'Selamat malam. Terima kasih atas kerja kerasnya.',
  },
  {
    trackNum: 4,
    jp: 'おやすみなさい',
    furigana: 'おやすみなさい',
    romaji: 'oyasuminasai',
    meaningId: 'Selamat tidur / Selamat beristirahat',
    explanation: 'Diucapkan sebelum tidur atau saat berpisah larut malam untuk beristirahat.',
    exampleJp: 'おやすみなさい。また あした。',
    exampleId: 'Selamat istirahat. Sampai besok.',
  },
  {
    trackNum: 5,
    jp: 'さようなら ／ またあした',
    furigana: 'さようなら ／ またあした',
    romaji: 'sayounara / mata ashita',
    meaningId: 'Selamat tinggal / Sampai jumpa besok',
    explanation: 'Salam perpisahan; di kelas atau kantor sehari-hari lebih sering memakai またあした.',
    exampleJp: 'さようなら。また あした。',
    exampleId: 'Selamat tinggal. Sampai besok.',
  },
  {
    trackNum: 6,
    jp: 'ありがとうございます',
    furigana: 'ありがとうございます',
    romaji: 'arigatou gozaimasu',
    meaningId: 'Terima kasih (sopan)',
    explanation: 'Ungkapan terima kasih sopan dalam segala situasi.',
    exampleJp: 'はい、だいじょうぶです。ありがとうございます。',
    exampleId: 'Ya, baik-baik saja. Terima kasih.',
  },
  {
    trackNum: 7,
    jp: 'すみません',
    furigana: 'すみません',
    romaji: 'sumimasen',
    meaningId: 'Permisi / Maaf',
    explanation: 'Dipakai untuk memanggil seseorang ("permisi"), meminta maaf ringan, atau berterima kasih atas bantuan.',
    exampleJp: 'すみません、もういちど おねがいします。',
    exampleId: 'Permisi/maaf, tolong ulangi sekali lagi.',
  },
  {
    trackNum: 8,
    jp: 'ごめんなさい',
    furigana: 'ごめんなさい',
    romaji: 'gomennasai',
    meaningId: 'Maaf (meminta maaf atas kesalahan)',
    explanation: 'Ungkapan meminta maaf yang umum dipakai kepada keluarga, teman, atau rekan dekat.',
    exampleJp: 'おそくなって、ごめんなさい。',
    exampleId: 'Maaf saya datang terlambat.',
  },
  {
    trackNum: 9,
    jp: 'いってきます ／ いってらっしゃい',
    furigana: 'いってきます ／ いってらっしゃい',
    romaji: 'ittekimasu / itterasshai',
    meaningId: 'Saya berangkat / Hati-hati di jalan',
    explanation: 'Pasangan salam ketika seseorang keluar dari rumah/asrama/kantor dan akan kembali lagi.',
    exampleJp: 'いってきます。——いってらっしゃい。',
    exampleId: 'Saya berangkat dulu. — Hati-hati di jalan.',
  },
  {
    trackNum: 10,
    jp: 'ただいま ／ おかえりなさい',
    furigana: 'ただいま ／ おかえりなさい',
    romaji: 'tadaima / okaerinasai',
    meaningId: 'Saya pulang / Selamat datang kembali',
    explanation: 'Pasangan salam saat tiba kembali di rumah atau asrama.',
    exampleJp: 'ただいま。——おかえりなさい。',
    exampleId: 'Saya pulang. — Selamat datang kembali.',
  },
  {
    trackNum: 11,
    jp: 'いただきます ／ ごちそうさまでした',
    furigana: 'いただきます ／ ごちそうさまでした',
    romaji: 'itadakimasu / gochisousama deshita',
    meaningId: 'Selamat makan (sebelum makan) / Terima kasih atas hidangannya (sesudah makan)',
    explanation: 'Ungkapan syukur sebelum memulai makan dan sesudah selesai makan.',
    exampleJp: 'いただきます。……ごちそうさまでした。',
    exampleId: 'Selamat makan. ... Terima kasih atas makanannya.',
  },
  {
    trackNum: 12,
    jp: 'おつかれさまです',
    furigana: 'おつかれさまです',
    romaji: 'otsukaresama desu',
    meaningId: 'Terima kasih atas kerja kerasnya',
    explanation: 'Salam wajib antar rekan kerja di Jepang saat berpapasan atau selesai bertugas.',
    exampleJp: 'おつかれさまです。また あした。',
    exampleId: 'Terima kasih atas kerja kerasnya. Sampai besok.',
  },
  {
    trackNum: 13,
    jp: 'おさきに しつれいします',
    furigana: 'おさきに しつれいします',
    romaji: 'osaki ni shitsurei shimasu',
    meaningId: 'Permisi saya pulang duluan',
    explanation: 'Salam sopan ketika meninggalkan kantor/tempat kerja mendahului rekan yang masih bekerja.',
    exampleJp: 'おさきに しつれいします。——おつかれさまでした。',
    exampleId: 'Saya permisi pulang duluan. — Terima kasih atas kerja kerasnya.',
  },
  {
    trackNum: 14,
    jp: 'だいじょうぶですか',
    furigana: 'だいじょうぶですか',
    romaji: 'daijoubu desu ka',
    meaningId: 'Apakah tidak apa-apa? / Apakah baik-baik saja?',
    explanation: 'Menanyakan kondisi atau memastikan lawan bicara tidak mengalami kesulitan.',
    exampleJp: 'しごとは どうですか。だいじょうぶですか。',
    exampleId: 'Bagaimana pekerjaannya? Apakah baik-baik saja?',
  },
  {
    trackNum: 15,
    jp: 'はい、だいじょうぶです',
    furigana: 'はい、だいじょうぶです',
    romaji: 'hai, daijoubu desu',
    meaningId: 'Ya, tidak apa-apa / baik-baik saja',
    explanation: 'Respons positif bahwa kondisi aman atau tidak bermasalah.',
    exampleJp: 'はい、だいじょうぶです。ありがとうございます。',
    exampleId: 'Ya, baik-baik saja. Terima kasih.',
  },
  {
    trackNum: 16,
    jp: 'もういちど おねがいします',
    furigana: 'もういちど おねがいします',
    romaji: 'mou ichido onegaishimasu',
    meaningId: 'Tolong ulangi sekali lagi',
    explanation: 'Ungkapan penting saat belum menangkap ucapan lawan bicara di kelas maupun tempat kerja.',
    exampleJp: 'すみません、もういちど おねがいします。',
    exampleId: 'Maaf, tolong ulangi sekali lagi.',
  },
  {
    trackNum: 17,
    jp: 'ゆっくり おねがいします',
    furigana: 'ゆっくり おねがいします',
    romaji: 'yukkuri onegaishimasu',
    meaningId: 'Tolong bicara perlahan-lahan',
    explanation: 'Digunakan untuk meminta lawan bicara berbicara lebih pelan.',
    exampleJp: 'すみません、ゆっくり おねがいします。',
    exampleId: 'Maaf, tolong bicara perlahan.',
  },
  {
    trackNum: 18,
    jp: 'わかりました ／ わかりません',
    furigana: 'わかりました ／ わかりません',
    romaji: 'wakarimashita / wakarimasen',
    meaningId: 'Saya mengerti / Saya tidak mengerti',
    explanation: 'Menyatakan pemahaman atas instruksi atau penjelasan.',
    exampleJp: 'はい、わかりました。',
    exampleId: 'Baik, saya mengerti.',
  },
  {
    trackNum: 19,
    jp: 'きいてください',
    furigana: 'きいてください',
    romaji: 'kiite kudasai',
    meaningId: 'Tolong dengarkan',
    explanation: 'Instruksi kelas standar ketika memutar audio atau menyimak guru.',
    exampleJp: 'CDを きいてください。',
    exampleId: 'Tolong dengarkan CD-nya.',
  },
  {
    trackNum: 20,
    jp: 'いってください',
    furigana: 'いってください',
    romaji: 'itte kudasai',
    meaningId: 'Tolong ucapkan',
    explanation: 'Instruksi kelas untuk menirukan atau mengucapkan kalimat.',
    exampleJp: 'もういちど いってください。',
    exampleId: 'Tolong ucapkan sekali lagi.',
  },
  {
    trackNum: 21,
    jp: 'よんでください',
    furigana: 'よんでください',
    romaji: 'yonde kudasai',
    meaningId: 'Tolong baca',
    explanation: 'Instruksi kelas untuk membaca teks atau kosakata.',
    exampleJp: 'ここを よんでください。',
    exampleId: 'Tolong baca bagian ini.',
  },
  {
    trackNum: 22,
    jp: 'かいてください',
    furigana: 'かいてください',
    romaji: 'kaite kudasai',
    meaningId: 'Tolong tulis',
    explanation: 'Instruksi untuk menuliskan nama atau jawaban.',
    exampleJp: 'なまえを かいてください。',
    exampleId: 'Tolong tulis nama Anda.',
  },
  {
    trackNum: 23,
    jp: 'みてください',
    furigana: 'みてください',
    romaji: 'mite kudasai',
    meaningId: 'Tolong lihat',
    explanation: 'Instruksi kelas untuk memperhatikan papan tulis atau gambar.',
    exampleJp: 'えを みてください。',
    exampleId: 'Tolong lihat gambarnya.',
  },
  {
    trackNum: 24,
    jp: 'あけてください ／ しめてください',
    furigana: 'あけてください ／ しめてください',
    romaji: 'akete kudasai / shimete kudasai',
    meaningId: 'Tolong buka / Tolong tutup',
    explanation: 'Instruksi membuka atau menutup buku, pintu, atau jendela.',
    exampleJp: 'ほんを あけてください。',
    exampleId: 'Tolong buka bukunya.',
  },
];

/**
 * Pola ungkapan dasar Bab 1 Irodori A1 (diadaptasi dari instruksi & respons Bab 1).
 */
function buildLegacyA1BunpouItems(): CurriculumItem[] {
  return [
    {
      id: 'irodori-a1-bunpou-01-01',
      track: 'irodori',
      levelId: 'A1',
      category: 'bunpou',
      chapter: 1,
      chapterLabel: '第1課',
      titleJp: '〜てください',
      furigana: '〜てください',
      romaji: '~te kudasai',
      meaningId: 'Tolong lakukan... (instruksi/permintaan sopan)',
      pdfUrl: '',
      audioUrl: '',
      examples: [
        {
          jp: 'きいてください。',
          furigana: 'きいてください。',
          romaji: 'kiite kudasai.',
          meaningId: 'Tolong dengarkan.',
        },
        {
          jp: 'なまえを かいてください。',
          furigana: 'なまえを かいてください。',
          romaji: 'namae o kaite kudasai.',
          meaningId: 'Tolong tulis nama Anda.',
        },
      ],
      explanation:
        'Digunakan oleh guru, rekan kerja, atau lawan bicara untuk meminta seseorang melakukan sesuatu secara sopan (mis. きいてください, よんでください, みてください).',
      sortOrder: 1,
      source: 'legacy-seed',
      bunpouMeta: {
        code: 'A1-01-01',
        formula: 'Kata Kerja Bentuk て + ください',
      },
    },
    {
      id: 'irodori-a1-bunpou-01-02',
      track: 'irodori',
      levelId: 'A1',
      category: 'bunpou',
      chapter: 1,
      chapterLabel: '第1課',
      titleJp: '〜おねがいします',
      furigana: '〜おねがいします',
      romaji: '~onegaishimasu',
      meaningId: 'Tolong... / Mohon...',
      pdfUrl: '',
      audioUrl: '',
      examples: [
        {
          jp: 'もういちど おねがいします。',
          furigana: 'もういちど おねがいします。',
          romaji: 'mou ichido onegaishimasu.',
          meaningId: 'Tolong ulangi sekali lagi.',
        },
        {
          jp: 'ゆっくり おねがいします。',
          furigana: 'ゆっくり おねがいします。',
          romaji: 'yukkuri onegaishimasu.',
          meaningId: 'Tolong bicara perlahan-lahan.',
        },
      ],
      explanation:
        'Ungkapan sopan praktis pada tingkat pemula (A1) untuk meminta lawan bicara mengulangi ucapan atau berbicara lebih pelan.',
      sortOrder: 2,
      source: 'legacy-seed',
      bunpouMeta: {
        code: 'A1-01-02',
        formula: 'Kata Keterangan（もういちど・ゆっくり）+ おねがいします',
      },
    },
  ];
}

/**
 * Mengadaptasi 18 bab Irodori A1 (`irodoriA1Curriculum.ts`) ke bucket `irodori:A1:materi`,
 * serta membuat kerangka 18 bab (`第1課`–`第18課`) untuk `A2-1` dan `A2-2`.
 */
export function adaptIrodoriChapterToCurriculumItem(
  ch: IrodoriChapter,
  levelId: 'A1' | 'A2-1' | 'A2-2' = 'A1',
): CurriculumItem {
  const padded = String(ch.kai).padStart(2, '0');
  const titleJp = ch.titleJp?.trim() || ch.labelJp;
  const furigana = deriveFuriganaFromJapanese(titleJp);
  const romaji = deriveRomajiFromJapanese(titleJp, furigana);
  const firstAudioUrl =
    ch.lesson.audioTracks?.find((t) => Boolean(t.audioUrl?.trim()))?.audioUrl?.trim() || '';
  const resolvedPdfUrl = (() => {
    if (ch.lesson.pdfUrl?.trim()) return ch.lesson.pdfUrl.trim();
    if (ch.presentation.pdfUrl?.trim()) return ch.presentation.pdfUrl.trim();
    const src = ch.lesson.pdfSource?.trim() || '';
    if (
      (src.startsWith('/') || src.startsWith('http://') || src.startsWith('https://')) &&
      src.toLowerCase().includes('.pdf')
    ) {
      return src;
    }
    const slide = ch.presentation.slideUrl?.trim() || '';
    if (
      (slide.startsWith('/') || slide.startsWith('http://') || slide.startsWith('https://')) &&
      slide.toLowerCase().includes('.pdf')
    ) {
      return slide;
    }
    return '';
  })();

  const examples: CurriculumExample[] = (ch.lesson.chokaiScripts || []).map((script) => {
    const furi = deriveFuriganaFromJapanese(script.jp);
    return {
      jp: script.jp,
      furigana: furi,
      romaji: kanaToRomaji(furi),
      meaningId: script.idText || script.title,
    };
  });

  const explanationParts = [
    ch.lesson.summary?.trim(),
    ch.presentation.notes?.trim(),
    ch.lesson.notes?.trim(),
  ].filter((part): part is string => Boolean(part));

  return {
    id: `irodori-${levelId.toLowerCase()}-materi-${padded}`,
    track: 'irodori',
    levelId,
    category: 'materi',
    chapter: ch.kai,
    chapterLabel: ch.labelJp,
    titleJp,
    furigana,
    romaji,
    meaningId: ch.titleId?.trim() || `Materi ${ch.labelJp} (${levelId})`,
    pdfUrl: resolvedPdfUrl,
    audioUrl: firstAudioUrl,
    examples,
    explanation:
      explanationParts.join('\n\n') ||
      `Slot materi presentasi & pelajaran ${ch.labelJp} (${levelId}).`,
    sortOrder: ch.kai,
    source: 'legacy-seed',
    updatedAt: ch.lesson.updatedAt || ch.presentation.updatedAt,
    materiMeta: {
      slug: ch.slug,
      lessonRefId: ch.lesson.lessonRefId,
      storagePrefix: ch.lesson.storagePrefix,
      presentationTitle: ch.presentation.title,
      slideUrl: ch.presentation.slideUrl,
      embedUrl: ch.presentation.embedUrl,
      fileName: ch.presentation.fileName,
      imageUrls: ch.presentation.imageUrls ? [...ch.presentation.imageUrls] : [],
      presentationNotes: ch.presentation.notes,
      pdfUrl: resolvedPdfUrl || undefined,
      pdfSource: ch.lesson.pdfSource,
      audioZipSource: ch.lesson.audioZipSource,
      audioCount: ch.lesson.audioCount ?? 0,
      imageCount: ch.lesson.imageCount ?? 0,
      lessonNotes: ch.lesson.notes,
      audioTracks: ch.lesson.audioTracks ? ch.lesson.audioTracks.map((t) => ({ ...t })) : [],
      illustrations: ch.lesson.illustrations ? ch.lesson.illustrations.map((i) => ({ ...i })) : [],
      chokaiScripts: ch.lesson.chokaiScripts ? ch.lesson.chokaiScripts.map((s) => ({ ...s })) : [],
    },
  };
}

function buildScaffoldIrodoriLevelMateri(levelId: 'A2-1' | 'A2-2'): CurriculumItem[] {
  const levelSlug = levelId.toLowerCase();
  return Array.from({ length: IRODORI_MAX_CHAPTER }, (_, idx) => {
    const kai = idx + 1;
    const padded = String(kai).padStart(2, '0');
    const labelJp = `第${kai}課`;
    return {
      id: `irodori-${levelSlug}-materi-${padded}`,
      track: 'irodori',
      levelId,
      category: 'materi',
      chapter: kai,
      chapterLabel: labelJp,
      titleJp: labelJp,
      furigana: `だい${kai}か`,
      romaji: `dai-${kai}-ka`,
      meaningId: `Materi ${labelJp} (${levelId}) — Belum diisi`,
      pdfUrl: '',
      audioUrl: '',
      examples: [],
      explanation: `Slot materi presentasi & pelajaran ${labelJp} untuk level ${levelId}.`,
      sortOrder: kai,
      source: 'legacy-seed',
      materiMeta: {
        slug: `kai-${padded}`,
        lessonRefId: `${levelSlug}-kai-${padded}`,
        storagePrefix: `irodori/${levelSlug}/kai-${padded}`,
        presentationTitle: `Materi Presentasi — ${labelJp} (${levelId})`,
        audioCount: 0,
        imageCount: 0,
        audioTracks: [],
        illustrations: [],
        chokaiScripts: [],
      },
    };
  });
}

function buildLegacyA1KotobaItems(a1Chapters: IrodoriChapter[]): CurriculumItem[] {
  const ch1 = a1Chapters.find((c) => c.kai === 1);
  const trackByNum = new Map<number, string>();
  for (const t of ch1?.lesson.audioTracks || []) {
    if (t.audioUrl?.trim()) {
      trackByNum.set(t.trackNumber, t.audioUrl.trim());
    }
  }

  return A1_KAI01_KOTOBA_SEED.map((seed) => {
    const padded = String(seed.trackNum).padStart(2, '0');
    const exFuri = deriveFuriganaFromJapanese(seed.exampleJp);
    return {
      id: `irodori-a1-kotoba-01-${padded}`,
      track: 'irodori',
      levelId: 'A1',
      category: 'kotoba',
      chapter: 1,
      chapterLabel: '第1課',
      titleJp: seed.jp,
      furigana: seed.furigana,
      romaji: seed.romaji,
      meaningId: seed.meaningId,
      pdfUrl: '',
      audioUrl: trackByNum.get(seed.trackNum) || '',
      examples: [
        {
          jp: seed.exampleJp,
          furigana: exFuri,
          romaji: kanaToRomaji(exFuri),
          meaningId: seed.exampleId,
        },
      ],
      explanation: seed.explanation,
      sortOrder: seed.trackNum,
      tags: ['aisatsu', 'kai-01', `X_L01_${padded}.mp3`],
      source: 'legacy-seed',
    };
  });
}

function buildLegacyA1RenshuuItems(a1Chapters: IrodoriChapter[]): CurriculumItem[] {
  const ch1 = a1Chapters.find((c) => c.kai === 1);
  if (!ch1) return [];

  const items: CurriculumItem[] = [];
  const scriptsByTrack = new Map<number, { jp: string; idText?: string }>();
  for (const sc of ch1.lesson.chokaiScripts || []) {
    if (sc.trackNumber) {
      scriptsByTrack.set(sc.trackNumber, { jp: sc.jp, idText: sc.idText });
    }
  }

  const drillTracks = (ch1.lesson.audioTracks || []).filter((t) => t.trackNumber >= 25);
  drillTracks.forEach((track, idx) => {
    const padded = String(track.trackNumber).padStart(2, '0');
    const linkedScript = scriptsByTrack.get(track.trackNumber);
    const jpScript = track.scriptJp || linkedScript?.jp || track.title;
    const idScript =
      track.scriptId ||
      linkedScript?.idText ||
      `Latihan menyimak & pengucapan Bab 1 (${track.fileName})`;
    const furi = deriveFuriganaFromJapanese(jpScript);

    items.push({
      id: `irodori-a1-renshuu-01-${padded}`,
      track: 'irodori',
      levelId: 'A1',
      category: 'renshuu',
      chapter: 1,
      chapterLabel: '第1課',
      titleJp: track.title,
      furigana: furi,
      romaji: kanaToRomaji(furi),
      meaningId: idScript,
      pdfUrl: '',
      audioUrl: track.audioUrl?.trim() || '',
      examples: linkedScript
        ? [
            {
              jp: linkedScript.jp,
              furigana: furi,
              romaji: kanaToRomaji(furi),
              meaningId: linkedScript.idText || track.title,
            },
          ]
        : [],
      explanation: `Latihan audio 第1課 (${track.fileName} dari ${ch1.lesson.audioZipSource || 'X_audio_L01.zip'}).`,
      sortOrder: idx + 1,
      tags: ['chokai', 'kai-01', track.fileName],
      source: 'legacy-seed',
    });
  });

  return items;
}

/**
 * Mengadaptasi 64 pola kalimat JFT-Basic A2 (`rangkumanBunpouData.ts`) ke bucket
 * `to-junbi:TO:bunpou-summary` tanpa mengubah isi kalimat Jepang N5 aslinya.
 */
export function adaptBunpouPatternToCurriculumItem(pattern: BunpouPattern): CurriculumItem {
  const furigana = deriveFuriganaFromJapanese(pattern.titleJp);
  const romaji =
    PATTERN_ROMAJI[pattern.number] || deriveRomajiFromJapanese(pattern.titleJp, furigana);

  const examples: CurriculumExample[] = pattern.examples.map((ex) => {
    const exFuri = deriveFuriganaFromJapanese(ex.jp);
    return {
      jp: ex.jp,
      furigana: exFuri,
      romaji: kanaToRomaji(exFuri),
      meaningId: ex.id,
    };
  });

  const explanationWithNuance = pattern.nuanceCallout
    ? `${pattern.explanation}\n\nCatatan Nuansa: ${pattern.nuanceCallout}`
    : pattern.explanation;

  return {
    id: `bunpou-summary-${pattern.code}`,
    track: 'to-junbi',
    levelId: 'TO',
    category: 'bunpou-summary',
    chapter: pattern.number,
    chapterLabel: `#${pattern.code} · ${pattern.groupLabel}`,
    titleJp: pattern.titleJp,
    furigana,
    romaji,
    meaningId: pattern.meaning,
    pdfUrl: '',
    audioUrl: '',
    examples,
    explanation: explanationWithNuance,
    sortOrder: pattern.number,
    tags: [pattern.code, `group-${pattern.groupId}`, pattern.groupLabel],
    source: 'legacy-seed',
    bunpouMeta: {
      patternNumber: pattern.number,
      code: pattern.code,
      groupId: pattern.groupId,
      groupLabel: pattern.groupLabel,
      formula: pattern.formula,
      nuanceCallout: pattern.nuanceCallout,
    },
  };
}

/**
 * Mengadaptasi `ExamStep` (`TO UCHIHA`) ke bucket `to-junbi:TO:step-pack`.
 */
export function adaptExamStepToCurriculumItem(step: ExamStep): CurriculumItem {
  const isCrucial =
    step.stepNumber >= CRUCIAL_STEP_MIN && step.stepNumber <= CRUCIAL_STEP_MAX;
  return {
    id: `to-step-pack-${String(step.stepNumber).padStart(2, '0')}`,
    track: 'to-junbi',
    levelId: 'TO',
    category: 'step-pack',
    chapter: step.stepNumber,
    chapterLabel: `Step ${step.stepNumber}`,
    titleJp: step.title,
    furigana: deriveFuriganaFromJapanese(step.title),
    romaji: `Step ${step.stepNumber}`,
    meaningId:
      step.subtitle ||
      `Paket Simulasi JFT-Basic Step ${step.stepNumber} (${step.durationMinutes} menit, KKM ${step.passingScore}/${step.maxScore})`,
    pdfUrl: '',
    audioUrl: '',
    examples: [],
    explanation: `Durasi: ${step.durationMinutes} menit · KKM: ${step.passingScore}/${step.maxScore}${isCrucial ? ' · Kategori: KRUSIAL (Akses Langsung)' : ''}`,
    sortOrder: step.stepNumber,
    tags: isCrucial ? ['crucial', `step-${step.stepNumber}`] : [`step-${step.stepNumber}`],
    source: 'supabase-sync',
    stepPackMeta: {
      subtitle: step.subtitle,
      durationMinutes: step.durationMinutes,
      passingScore: step.passingScore,
      maxScore: step.maxScore,
      isCrucial,
    },
  };
}

/**
 * Mengadaptasi `Question` (`TO UCHIHA`) ke bucket `to-junbi:TO:to-bank`.
 */
export function adaptQuestionToCurriculumItem(q: Question, sortOrder?: number): CurriculumItem {
  const furigana = deriveFuriganaFromJapanese(q.promptJp);
  const romaji = kanaToRomaji(furigana);
  const correctAnswerText = q.options[q.correctIndex] || '';

  const examples: CurriculumExample[] = q.audioScriptJp
    ? [
        {
          jp: q.audioScriptJp,
          furigana: deriveFuriganaFromJapanese(q.audioScriptJp),
          romaji: kanaToRomaji(deriveFuriganaFromJapanese(q.audioScriptJp)),
          meaningId: q.audioScriptId || 'Skrip audio Chōkai',
          audioUrl: q.audioUrl,
        },
      ]
    : [];

  return {
    id: q.id,
    track: 'to-junbi',
    levelId: 'TO',
    category: 'to-bank',
    chapter: q.stepNumber,
    chapterLabel: `Step ${q.stepNumber}`,
    titleJp: q.promptJp,
    furigana,
    romaji,
    meaningId: q.promptId?.trim() || (correctAnswerText ? `Kunci: ${correctAnswerText}` : q.section),
    pdfUrl: '',
    audioUrl: q.audioUrl || '',
    examples,
    explanation: q.explanation,
    sortOrder,
    tags: [q.section, `step-${q.stepNumber}`],
    source: 'supabase-sync',
    quizMeta: {
      section: q.section,
      points: q.points,
      highlightTargets: q.highlightTargets,
      options: [...q.options],
      optionImages: q.optionImages ? [...q.optionImages] : undefined,
      correctIndex: q.correctIndex,
      optionExplanations: q.optionExplanations ? [...q.optionExplanations] : undefined,
      wrongReasons: q.wrongReasons ? { ...q.wrongReasons } : undefined,
      imageUrl: q.imageUrl,
      imageCaption: q.imageCaption,
      imageQualityMode: q.imageQualityMode,
      audioScriptJp: q.audioScriptJp,
      audioScriptId: q.audioScriptId,
      maxAudioPlays: q.maxAudioPlays,
    },
  };
}

/**
 * Mengonversi balik `CurriculumItem` (`category: 'to-bank'`) ke bentuk `Question`
 * untuk sinkronisasi ke endpoint `/api/admin/questions/import` Supabase.
 */
export function curriculumItemToQuestion(item: CurriculumItem): Question | null {
  if (!item.quizMeta || item.quizMeta.options.length < 2) return null;
  return {
    id: item.id,
    stepNumber: Math.max(1, Math.trunc(item.chapter) || 1),
    section: item.quizMeta.section || 'MOJI_GOI',
    points: item.quizMeta.points,
    promptJp: item.titleJp,
    promptId: item.meaningId,
    highlightTargets: item.quizMeta.highlightTargets,
    options: [...item.quizMeta.options],
    optionImages: item.quizMeta.optionImages,
    correctIndex: item.quizMeta.correctIndex,
    explanation: item.explanation,
    optionExplanations: item.quizMeta.optionExplanations,
    wrongReasons: item.quizMeta.wrongReasons,
    imageUrl: item.quizMeta.imageUrl,
    imageCaption: item.quizMeta.imageCaption,
    imageQualityMode: item.quizMeta.imageQualityMode,
    audioUrl: item.audioUrl || undefined,
    audioScriptJp: item.quizMeta.audioScriptJp || item.examples[0]?.jp,
    audioScriptId: item.quizMeta.audioScriptId || item.examples[0]?.meaningId,
    maxAudioPlays: item.quizMeta.maxAudioPlays,
  };
}

/**
 * Mengonversi balik `CurriculumItem` (`category: 'step-pack'`) ke bentuk `ExamStep`.
 */
export function curriculumItemToExamStep(item: CurriculumItem): ExamStep {
  const stepNum = Math.max(1, Math.trunc(item.chapter) || 1);
  return {
    stepNumber: stepNum,
    title: item.titleJp || `Step ${stepNum} — Simulasi JFT-Basic`,
    subtitle: item.stepPackMeta?.subtitle || item.meaningId || '',
    durationMinutes: item.stepPackMeta?.durationMinutes || 60,
    passingScore: item.stepPackMeta?.passingScore || 220,
    maxScore: item.stepPackMeta?.maxScore || 250,
  };
}

/**
 * Cache in-memory untuk bank soal TO UCHIHA yang di-hydrate dari API/Supabase saat sesi berjalan,
 * sehingga tidak memenuhi kuota 5MB `localStorage` bila jumlah soal mencapai ribuan.
 */
let runtimeToBankItems: CurriculumItem[] = [];
let runtimeStepPackItems: CurriculumItem[] = [];

function buildBaseLegacyBuckets(): Record<CurriculumBucketKey, CurriculumItem[]> {
  const map = {} as Record<CurriculumBucketKey, CurriculumItem[]>;

  for (const track of CURRICULUM_TRACKS) {
    for (const levelId of VALID_LEVELS_BY_TRACK[track]) {
      for (const category of VALID_CATEGORIES_BY_TRACK[track]) {
        map[makeBucketKey(track, levelId, category)] = [];
      }
    }
  }

  const a1Chapters = loadIrodoriA1Chapters();
  map['irodori:A1:materi'] = a1Chapters.map((ch) => adaptIrodoriChapterToCurriculumItem(ch, 'A1'));
  map['irodori:A2-1:materi'] = buildScaffoldIrodoriLevelMateri('A2-1');
  map['irodori:A2-2:materi'] = buildScaffoldIrodoriLevelMateri('A2-2');

  map['irodori:A1:kotoba'] = buildLegacyA1KotobaItems(a1Chapters);
  map['irodori:A1:bunpou'] = buildLegacyA1BunpouItems();
  map['irodori:A1:renshuu'] = buildLegacyA1RenshuuItems(a1Chapters);

  map['to-junbi:TO:bunpou-summary'] = BUNPOU_PATTERNS.map((p) =>
    adaptBunpouPatternToCurriculumItem(p),
  );
  map['to-junbi:TO:step-pack'] = [...runtimeStepPackItems];
  map['to-junbi:TO:to-bank'] = [...runtimeToBankItems];

  return map;
}

function readStoredSnapshot(): CurriculumStoreSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CURRICULUM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CurriculumStoreSnapshot;
    if (!parsed || typeof parsed !== 'object' || !parsed.buckets) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredSnapshot(snapshot: CurriculumStoreSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CURRICULUM_STORAGE_KEY, JSON.stringify(snapshot));
    window.dispatchEvent(new CustomEvent(CURRICULUM_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function mergeItemsById(baseItems: CurriculumItem[], storedItems: CurriculumItem[]): CurriculumItem[] {
  const byId = new Map<string, CurriculumItem>();
  for (const item of baseItems) {
    byId.set(item.id, item);
  }
  for (const item of storedItems) {
    if (item && typeof item.id === 'string' && item.id.trim()) {
      byId.set(item.id, {
        ...item,
        pdfUrl: typeof item.pdfUrl === 'string' ? item.pdfUrl : '',
        audioUrl: typeof item.audioUrl === 'string' ? item.audioUrl : '',
      });
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    if (a.chapter !== b.chapter) return a.chapter - b.chapter;
    return (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999);
  });
}

/**
 * Memuat seluruh bucket kurikulum (gabungan adaptasi dataset lama + data hasil impor di `localStorage`).
 */
export function loadCurriculumBuckets(): Record<CurriculumBucketKey, CurriculumBucket> {
  const baseMap = buildBaseLegacyBuckets();
  const stored = readStoredSnapshot();
  const now = new Date().toISOString();
  const result = {} as Record<CurriculumBucketKey, CurriculumBucket>;

  for (const [rawKey, baseItems] of Object.entries(baseMap) as Array<
    [CurriculumBucketKey, CurriculumItem[]]
  >) {
    const [track, levelId, category] = rawKey.split(':') as [
      CurriculumTrack,
      CurriculumLevelId,
      CurriculumCategory,
    ];
    const savedBucket = stored?.buckets?.[rawKey];
    const savedItems = Array.isArray(savedBucket?.items) ? savedBucket!.items : [];
    result[rawKey] = {
      key: rawKey,
      track,
      levelId,
      category,
      items: mergeItemsById(baseItems, savedItems),
      updatedAt: savedBucket?.updatedAt || now,
    };
  }

  return result;
}

export function getCurriculumItems(filter?: {
  track?: CurriculumTrack;
  levelId?: CurriculumLevelId;
  category?: CurriculumCategory;
  chapter?: number;
}): CurriculumItem[] {
  const buckets = loadCurriculumBuckets();
  const out: CurriculumItem[] = [];
  for (const bucket of Object.values(buckets)) {
    if (filter?.track && bucket.track !== filter.track) continue;
    if (filter?.levelId && bucket.levelId !== filter.levelId) continue;
    if (filter?.category && bucket.category !== filter.category) continue;
    for (const item of bucket.items) {
      if (typeof filter?.chapter === 'number' && item.chapter !== filter.chapter) continue;
      out.push(item);
    }
  }
  return out;
}

/**
 * Menjaga kompatibilitas dua arah dengan `irodoriA1Curriculum.ts`:
 * bila item `irodori:A1:materi` (`第1課`–`第18課`) diunggah lewat Importer,
 * perubahan langsung tersinkron ke `to_uchiha_irodori_a1_curriculum_v1`.
 */
function syncImportedA1MateriToLegacyChapters(items: CurriculumItem[]): void {
  const a1Materi = items.filter(
    (it) =>
      it.track === 'irodori' &&
      it.levelId === 'A1' &&
      it.category === 'materi' &&
      it.chapter >= IRODORI_MIN_CHAPTER &&
      it.chapter <= IRODORI_MAX_CHAPTER,
  );
  if (a1Materi.length === 0) return;

  const chapters = loadIrodoriA1Chapters();
  const now = new Date().toISOString();
  const byKai = new Map<number, CurriculumItem>();
  for (const it of a1Materi) {
    byKai.set(it.chapter, it);
  }

  const updated = chapters.map((ch) => {
    const incoming = byKai.get(ch.kai);
    if (!incoming) return ch;
    const meta = incoming.materiMeta;
    return {
      ...ch,
      titleJp: incoming.titleJp && incoming.titleJp !== ch.labelJp ? incoming.titleJp : ch.titleJp,
      titleId: incoming.meaningId || ch.titleId,
      presentation: {
        ...ch.presentation,
        title: meta?.presentationTitle || ch.presentation.title,
        slideUrl: meta?.slideUrl ?? ch.presentation.slideUrl,
        embedUrl: meta?.embedUrl ?? ch.presentation.embedUrl,
        fileName: meta?.fileName ?? ch.presentation.fileName,
        imageUrls: meta?.imageUrls ?? ch.presentation.imageUrls,
        notes: meta?.presentationNotes ?? ch.presentation.notes,
        updatedAt: now,
      },
      lesson: {
        ...ch.lesson,
        summary: incoming.explanation || ch.lesson.summary,
        pdfUrl: incoming.pdfUrl || meta?.pdfUrl || ch.lesson.pdfUrl,
        pdfSource: meta?.pdfSource ?? ch.lesson.pdfSource,
        audioZipSource: meta?.audioZipSource ?? ch.lesson.audioZipSource,
        audioCount: meta?.audioCount ?? ch.lesson.audioCount,
        imageCount: meta?.imageCount ?? ch.lesson.imageCount,
        notes: meta?.lessonNotes ?? ch.lesson.notes,
        audioTracks: meta?.audioTracks ?? ch.lesson.audioTracks,
        illustrations: meta?.illustrations ?? ch.lesson.illustrations,
        chokaiScripts: meta?.chokaiScripts ?? ch.lesson.chokaiScripts,
        updatedAt: now,
      },
    };
  });

  saveIrodoriA1Chapters(updated);
}

/**
 * Menyimpan/memperbarui batch `CurriculumItem` ke bucket masing-masing berdasarkan
 * kombinasi `track:levelId:category` tanpa menghapus konten yang sudah ada.
 */
export function upsertCurriculumItems(incomingItems: CurriculumItem[]): {
  upsertedCount: number;
  affectedBuckets: CurriculumBucketKey[];
} {
  if (incomingItems.length === 0) {
    return { upsertedCount: 0, affectedBuckets: [] };
  }

  const now = new Date().toISOString();
  const stored = readStoredSnapshot() || {
    version: 1,
    buckets: {},
    updatedAt: now,
  };

  const grouped = new Map<CurriculumBucketKey, CurriculumItem[]>();
  for (const item of incomingItems) {
    const key = makeBucketKey(item.track, item.levelId, item.category);
    const list = grouped.get(key) || [];
    list.push({ ...item, updatedAt: item.updatedAt || now });
    grouped.set(key, list);
  }

  for (const [key, groupItems] of grouped.entries()) {
    const [track, levelId, category] = key.split(':') as [
      CurriculumTrack,
      CurriculumLevelId,
      CurriculumCategory,
    ];

    // Untuk to-bank yang berukuran besar, tetap update cache runtime dan simpan batch ringkas
    if (key === 'to-junbi:TO:to-bank') {
      runtimeToBankItems = mergeItemsById(runtimeToBankItems, groupItems);
      continue;
    }
    if (key === 'to-junbi:TO:step-pack') {
      runtimeStepPackItems = mergeItemsById(runtimeStepPackItems, groupItems);
    }

    const existingStored = stored.buckets[key]?.items || [];
    stored.buckets[key] = {
      key,
      track,
      levelId,
      category,
      items: mergeItemsById(existingStored, groupItems),
      updatedAt: now,
    };
  }

  stored.updatedAt = now;
  syncImportedA1MateriToLegacyChapters(incomingItems);
  writeStoredSnapshot(stored);

  return {
    upsertedCount: incomingItems.length,
    affectedBuckets: Array.from(grouped.keys()),
  };
}

export function clearImportedCurriculumBucket(bucketKey?: CurriculumBucketKey): void {
  const stored = readStoredSnapshot();
  if (!stored) return;
  if (bucketKey) {
    delete stored.buckets[bucketKey];
  } else {
    stored.buckets = {};
  }
  stored.updatedAt = new Date().toISOString();
  writeStoredSnapshot(stored);
}

/**
 * Meng-hydrate data live `steps` & `questions` dari Supabase/API ke dalam bucket
 * `to-junbi:TO:step-pack` dan `to-junbi:TO:to-bank`.
 */
export function hydrateToJunbiBuckets(steps: ExamStep[], questions: Question[]): void {
  runtimeStepPackItems = steps.map((s) => adaptExamStepToCurriculumItem(s));
  runtimeToBankItems = questions.map((q, idx) => adaptQuestionToCurriculumItem(q, idx + 1));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CURRICULUM_UPDATED_EVENT));
  }
}

export function getCurriculumSummaryStats(): Array<{
  key: CurriculumBucketKey;
  track: CurriculumTrack;
  levelId: CurriculumLevelId;
  category: CurriculumCategory;
  count: number;
}> {
  const buckets = loadCurriculumBuckets();
  const list: Array<{
    key: CurriculumBucketKey;
    track: CurriculumTrack;
    levelId: CurriculumLevelId;
    category: CurriculumCategory;
    count: number;
  }> = [];

  for (const track of CURRICULUM_TRACKS) {
    for (const levelId of CURRICULUM_LEVEL_IDS) {
      if (!VALID_LEVELS_BY_TRACK[track].includes(levelId)) continue;
      for (const category of CURRICULUM_CATEGORIES) {
        if (!VALID_CATEGORIES_BY_TRACK[track].includes(category)) continue;
        const key = makeBucketKey(track, levelId, category);
        const bucket = buckets[key];
        list.push({
          key,
          track,
          levelId,
          category,
          count: bucket?.items.length || 0,
        });
      }
    }
  }

  return list;
}

export function loadCompletedCurriculumIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(IRODORI_PROGRESS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0));
  } catch {
    return new Set();
  }
}

export function toggleCurriculumItemCompleted(itemId: string, forceState?: boolean): Set<string> {
  const next = loadCompletedCurriculumIds();
  const shouldComplete = typeof forceState === 'boolean' ? forceState : !next.has(itemId);
  if (shouldComplete) {
    next.add(itemId);
  } else {
    next.delete(itemId);
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        IRODORI_PROGRESS_STORAGE_KEY,
        JSON.stringify(Array.from(next).sort()),
      );
      window.dispatchEvent(new CustomEvent(CURRICULUM_UPDATED_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

function buildCategoryStat(items: CurriculumItem[], completedIds: Set<string>): CategoryProgressStat {
  const total = items.length;
  let completed = 0;
  for (const it of items) {
    if (completedIds.has(it.id)) completed += 1;
  }
  const percent = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  return { completed, total, percent };
}

/**
 * Menghitung progres akumulasi suatu level Irodori (`A1`, `A2-1`, `A2-2`)
 * dari gabungan 4 kategori: `kotoba`, `bunpou`, `materi`, dan `renshuu`.
 */
export function computeIrodoriLevelProgress(
  levelId: IrodoriTrackLevelId,
  completedIdsInput?: Set<string>,
): IrodoriLevelProgressSummary {
  const completedIds = completedIdsInput ?? loadCompletedCurriculumIds();
  const buckets = loadCurriculumBuckets();

  const kotobaItems = buckets[makeBucketKey('irodori', levelId, 'kotoba')]?.items || [];
  const bunpouItems = buckets[makeBucketKey('irodori', levelId, 'bunpou')]?.items || [];
  const materiItems = buckets[makeBucketKey('irodori', levelId, 'materi')]?.items || [];
  const renshuuItems = buckets[makeBucketKey('irodori', levelId, 'renshuu')]?.items || [];

  const kotoba = buildCategoryStat(kotobaItems, completedIds);
  const bunpou = buildCategoryStat(bunpouItems, completedIds);
  const materi = buildCategoryStat(materiItems, completedIds);
  const renshuu = buildCategoryStat(renshuuItems, completedIds);

  const totalCompleted =
    kotoba.completed + bunpou.completed + materi.completed + renshuu.completed;
  const totalItems = kotoba.total + bunpou.total + materi.total + renshuu.total;
  const overallPercent =
    totalItems > 0 ? Math.min(100, Math.round((totalCompleted / totalItems) * 100)) : 0;

  return {
    levelId,
    kotoba,
    bunpou,
    materi,
    renshuu,
    totalCompleted,
    totalItems,
    overallPercent,
  };
}

export function computeAllIrodoriLevelsProgress(): Record<
  IrodoriTrackLevelId,
  IrodoriLevelProgressSummary
> {
  const completedIds = loadCompletedCurriculumIds();
  return {
    A1: computeIrodoriLevelProgress('A1', completedIds),
    'A2-1': computeIrodoriLevelProgress('A2-1', completedIds),
    'A2-2': computeIrodoriLevelProgress('A2-2', completedIds),
  };
}
