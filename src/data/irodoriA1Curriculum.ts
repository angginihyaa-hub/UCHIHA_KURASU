export interface PresentationSlot {
  title: string;
  slideUrl?: string;       // mis. link Canva / PDF / Google Slides / R2
  pdfUrl?: string;         // URL/path file PDF asli presentasi (di-render langsung via embed)
  notes?: string;          // catatan mengajar アンギ先生
  updatedAt?: string;
  /** Optional rich slot fields for UI preview/editing */
  embedUrl?: string;
  fileName?: string;
  imageUrls?: string[];
}

export interface LessonAudioTrack {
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

export interface LessonIllustration {
  id: string;
  title: string;
  imageUrl: string;
  caption?: string;
}

export interface LessonChokaiScript {
  id: string;
  trackNumber?: number;
  title: string;
  jp: string;
  idText?: string;
}

export interface LessonSlot {
  lessonRefId: string;     // mis. "a1-kai-01"
  summary?: string;
  pdfUrl?: string;         // URL/path PDF asli materi bab (di-render langsung tanpa diubah)
  pdfSource?: string;      // mis. "Bab 1.pdf"
  audioZipSource?: string; // mis. "X_audio_L01.zip"
  storagePrefix: string;   // mis. "irodori/a1/kai-01"
  audioCount?: number;     // 第1課 = 35
  imageCount?: number;     // 第1課 = 11
  notes?: string;
  updatedAt?: string;
  /** Optional rich media arrays populated per bab */
  audioTracks?: LessonAudioTrack[];
  illustrations?: LessonIllustration[];
  chokaiScripts?: LessonChokaiScript[];
}

export interface IrodoriChapter {
  kai: number;             // 1..18
  labelJp: string;         // "第1課" .. "第18課"
  slug: string;            // "kai-01" .. "kai-18"
  titleJp?: string;        // diisi bertahap saat materi masuk
  titleId?: string;
  presentation: PresentationSlot;
  lesson: LessonSlot;
}

/** Compatibility aliases */
export type PresentationMaterial = PresentationSlot;
export type LessonMaterial = LessonSlot;
export type IrodoriA1Lesson = IrodoriChapter;

export type LessonCompletenessStatus = 'ready' | 'partial' | 'empty';

export interface LessonCompletenessInfo {
  hasPresentation: boolean;
  hasLesson: boolean;
  status: LessonCompletenessStatus;
  label: 'Siap' | 'Sebagian' | 'Belum diisi';
}

export const IRODORI_A1_TITLE = 'いろどり入門の授業';
export const IRODORI_A1_SUBTITLE = 'Irodori 入門 (A1) · 講師: アンギ先生';
export const IRODORI_A1_COVER = '/images/irodori-a1-cover.jpg';
export const IRODORI_A2_1_COVER = '/images/irodori-a2-1-cover.jpg';
export const IRODORI_A2_2_COVER = '/images/irodori-a2-2-cover.jpg';
export const IRODORI_A1_COVER_URL = IRODORI_A1_COVER;
export const IRODORI_A1_STORAGE_KEY = 'to_uchiha_irodori_a1_curriculum_v1';

const L01_TRACK_TITLES: string[] = [
  'Track 01 · おはようございます (Salam Pagi)',
  'Track 02 · こんにちは (Salam Siang)',
  'Track 03 · こんばんは (Salam Malam)',
  'Track 04 · おやすみなさい (Selamat Tidur)',
  'Track 05 · さようなら / またあした',
  'Track 06 · ありがとうございます',
  'Track 07 · すみません (Permisi / Maaf)',
  'Track 08 · ごめんなさい',
  'Track 09 · いってきます / いってらっしゃい',
  'Track 10 · ただいま / おかえりなさい',
  'Track 11 · いただきます / ごちそうさまでした',
  'Track 12 · おつかれさまです',
  'Track 13 · おさきに しつれいします',
  'Track 14 · だいじょうぶですか',
  'Track 15 · はい、だいじょうぶです',
  'Track 16 · もういちど おねがいします',
  'Track 17 · ゆっくり おねがいします',
  'Track 18 · わかりました / わかりません',
  'Track 19 · きいてください (Dengarkan)',
  'Track 20 · いってください (Ucapkan)',
  'Track 21 · よんでください (Bacalah)',
  'Track 22 · かいてください (Tulislah)',
  'Track 23 · みてください (Lihatlah)',
  'Track 24 · あけてください / しめてください',
  'Track 25 · Chōkai Situasi 1 — Pagi di Tempat Kerja',
  'Track 26 · Chōkai Situasi 2 — Berterima Kasih',
  'Track 27 · Chōkai Situasi 3 — Meminta Tolong Ulangi',
  'Track 28 · Chōkai Situasi 4 — Pulang Kerja',
  'Track 29 · Kosakata Salam & Respon A',
  'Track 30 · Kosakata Salam & Respon B',
  'Track 31 · Latihan Pengucapan Vokal Panjang',
  'Track 32 · Latihan Intonasi Pertanyaan',
  'Track 33 · Percakapan Mini 1 (Kantor/Pabrik)',
  'Track 34 · Percakapan Mini 2 (Asrama)',
  'Track 35 · Review Bab 1 Lengkap (a1-kai-01)',
];

function createL01SeedTracks(): LessonAudioTrack[] {
  return L01_TRACK_TITLES.map((title, idx) => {
    const trackNum = idx + 1;
    const padded = String(trackNum).padStart(2, '0');
    return {
      id: `a1-kai-01-track-${padded}`,
      trackNumber: trackNum,
      fileName: `X_L01_${padded}.mp3`,
      title,
      audioUrl: '',
      durationLabel: 'Placeholder (X_audio_L01.zip)',
      scriptJp:
        trackNum === 1
          ? 'A: おはようございます。\nB: おはようございます。きょうも よろしくおねがいします。'
          : undefined,
      scriptId:
        trackNum === 1
          ? 'A: Selamat pagi. / B: Selamat pagi. Mohon bantuannya hari ini juga.'
          : undefined,
      isPlaceholder: true,
    };
  });
}

export const IRODORI_A1_CHAPTERS: IrodoriChapter[] = Array.from(
  { length: 18 },
  (_, idx) => {
    const kai = idx + 1;
    const padded = String(kai).padStart(2, '0');
    return {
      kai,
      labelJp: `第${kai}課`,
      slug: `kai-${padded}`,
      titleJp: kai === 1 ? 'おはようございます' : undefined,
      titleId: kai === 1 ? 'Salam di sekitar kita' : undefined,
      presentation: {
        title: `Materi Presentasi — 第${kai}課`,
      },
      lesson: {
        lessonRefId: `a1-kai-${padded}`,
        storagePrefix: `irodori/a1/kai-${padded}`,
        pdfSource: kai === 1 ? 'Bab 1.pdf' : undefined,
        audioZipSource: kai === 1 ? 'X_audio_L01.zip' : undefined,
        audioCount: kai === 1 ? 35 : 0,
        imageCount: kai === 1 ? 11 : 0,
        summary:
          kai === 1
            ? 'Seed awal Bab 1 (a1-kai-01 · 35 audio tracks dari X_audio_L01.zip & 11 gambar dari Bab 1.pdf). Ganti ringkasan, tautkan URL MP3, atau lengkapi skrip chōkai sesuai materi kelas.'
            : undefined,
        audioTracks: kai === 1 ? createL01SeedTracks() : [],
        illustrations: [],
        chokaiScripts:
          kai === 1
            ? [
                {
                  id: 'a1-kai-01-script-01',
                  trackNumber: 1,
                  title: 'Dialog Pembuka 第1課 (a1-kai-01)',
                  jp: 'A：おはようございます。\nB：おはようございます。\nA：しごとは どうですか。\nB：はい、だいじょうぶです。ありがとうございます。',
                  idText:
                    'A: Selamat pagi. / B: Selamat pagi. / A: Bagaimana pekerjaannya? / B: Ya, baik-baik saja. Terima kasih.',
                },
                {
                  id: 'a1-kai-01-script-02',
                  trackNumber: 25,
                  title: 'Chōkai Situasi — Salam Pulang & Istirahat',
                  jp: 'A：おさきに しつれいします。\nB：おつかれさまでした。また あした。',
                  idText: 'A: Saya permisi pulang duluan. / B: Terima kasih atas kerja kerasnya. Sampai besok.',
                },
              ]
            : [],
      },
    };
  },
);

function cloneDefaultChapters(): IrodoriChapter[] {
  return IRODORI_A1_CHAPTERS.map((ch) => ({
    ...ch,
    presentation: {
      ...ch.presentation,
      imageUrls: ch.presentation.imageUrls ? [...ch.presentation.imageUrls] : [],
    },
    lesson: {
      ...ch.lesson,
      audioTracks: ch.lesson.audioTracks ? ch.lesson.audioTracks.map((t) => ({ ...t })) : [],
      illustrations: ch.lesson.illustrations ? ch.lesson.illustrations.map((i) => ({ ...i })) : [],
      chokaiScripts: ch.lesson.chokaiScripts ? ch.lesson.chokaiScripts.map((s) => ({ ...s })) : [],
    },
  }));
}

export function getChapterCompleteness(chapter: IrodoriChapter): LessonCompletenessInfo {
  const p = chapter.presentation;
  const l = chapter.lesson;

  const hasPresentation = Boolean(
    p.slideUrl?.trim() ||
      p.pdfUrl?.trim() ||
      p.embedUrl?.trim() ||
      p.fileName?.trim() ||
      p.notes?.trim() ||
      (p.imageUrls && p.imageUrls.length > 0),
  );

  const hasLesson = Boolean(
    l.summary?.trim() ||
      l.notes?.trim() ||
      l.pdfUrl?.trim() ||
      l.pdfSource?.trim() ||
      l.audioZipSource?.trim() ||
      (l.audioCount && l.audioCount > 0) ||
      (l.imageCount && l.imageCount > 0) ||
      (l.audioTracks && l.audioTracks.length > 0) ||
      (l.illustrations && l.illustrations.length > 0) ||
      (l.chokaiScripts && l.chokaiScripts.length > 0),
  );

  if (hasPresentation && hasLesson) {
    return { hasPresentation, hasLesson, status: 'ready', label: 'Siap' };
  }
  if (hasPresentation || hasLesson) {
    return { hasPresentation, hasLesson, status: 'partial', label: 'Sebagian' };
  }
  return { hasPresentation, hasLesson, status: 'empty', label: 'Belum diisi' };
}

export function loadIrodoriA1Chapters(): IrodoriChapter[] {
  const base = cloneDefaultChapters();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(IRODORI_A1_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return base;

    const byKai = new Map<number, Partial<IrodoriChapter>>();
    for (const item of parsed) {
      if (item && typeof item === 'object') {
        const num = typeof item.kai === 'number' ? item.kai : undefined;
        if (num && num >= 1 && num <= 18) {
          byKai.set(num, item as Partial<IrodoriChapter>);
        }
      }
    }

    return base.map((def) => {
      const saved = byKai.get(def.kai);
      if (!saved) return def;
      return {
        ...def,
        titleJp: saved.titleJp !== undefined ? saved.titleJp : def.titleJp,
        titleId: saved.titleId !== undefined ? saved.titleId : def.titleId,
        presentation: {
          ...def.presentation,
          ...(saved.presentation || {}),
          imageUrls: Array.isArray(saved.presentation?.imageUrls)
            ? saved.presentation!.imageUrls
            : def.presentation.imageUrls || [],
        },
        lesson: {
          ...def.lesson,
          ...(saved.lesson || {}),
          audioTracks: Array.isArray(saved.lesson?.audioTracks)
            ? saved.lesson!.audioTracks
            : def.lesson.audioTracks || [],
          illustrations: Array.isArray(saved.lesson?.illustrations)
            ? saved.lesson!.illustrations
            : def.lesson.illustrations || [],
          chokaiScripts: Array.isArray(saved.lesson?.chokaiScripts)
            ? saved.lesson!.chokaiScripts
            : def.lesson.chokaiScripts || [],
        },
      };
    });
  } catch {
    return base;
  }
}

export function saveIrodoriA1Chapters(chapters: IrodoriChapter[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(IRODORI_A1_STORAGE_KEY, JSON.stringify(chapters));
  } catch {
    // Ignore localStorage quota errors
  }
}

export function updateChapterMeta(
  chapters: IrodoriChapter[],
  kai: number,
  patch: Pick<IrodoriChapter, 'titleJp' | 'titleId'>,
): IrodoriChapter[] {
  const next = chapters.map((ch) => (ch.kai === kai ? { ...ch, ...patch } : ch));
  saveIrodoriA1Chapters(next);
  return next;
}

export function updateChapterPresentation(
  chapters: IrodoriChapter[],
  kai: number,
  patch: Partial<PresentationSlot>,
): IrodoriChapter[] {
  const now = new Date().toISOString();
  const next = chapters.map((ch) =>
    ch.kai === kai
      ? {
          ...ch,
          presentation: {
            ...ch.presentation,
            ...patch,
            updatedAt: now,
          },
        }
      : ch,
  );
  saveIrodoriA1Chapters(next);
  return next;
}

export function updateChapterLesson(
  chapters: IrodoriChapter[],
  kai: number,
  patch: Partial<LessonSlot>,
): IrodoriChapter[] {
  const now = new Date().toISOString();
  const next = chapters.map((ch) =>
    ch.kai === kai
      ? {
          ...ch,
          lesson: {
            ...ch.lesson,
            ...patch,
            updatedAt: now,
          },
        }
      : ch,
  );
  saveIrodoriA1Chapters(next);
  return next;
}

export function resetIrodoriA1Chapter(chapters: IrodoriChapter[], kai: number): IrodoriChapter[] {
  const defaults = cloneDefaultChapters();
  const target = defaults.find((d) => d.kai === kai);
  if (!target) return chapters;
  const next = chapters.map((ch) => (ch.kai === kai ? target : ch));
  saveIrodoriA1Chapters(next);
  return next;
}
