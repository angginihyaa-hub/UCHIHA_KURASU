import {
  LETTER_TO_INDEX,
  getExpectedAnswerIndices,
  type AnswerLetter,
} from './irodoriA1AnswerKey';
import { IRODORI_A1_L01_TRACK_BY_CODE, type IrodoriL01Track } from './irodoriA1L01';

export interface IrodoriRenshuuQuestion {
  id: string;
  chapter: number; // 0 = 教室のことば, 1..18 = 第1課..第18課
  sectionNum: number;
  sectionTitle: string;
  subLabel: string;
  page: number;
  promptJp: string;
  promptId?: string;
  audioCode?: string | null;
  hasImage?: boolean;
  options: string[];
  correctIndices: number[];
}

export interface IrodoriRenshuuChapterMeta {
  chapter: number;
  labelJp: string;
  titleJp: string;
  titleId: string;
  pdfUrl: string;
  pdfFileName: string;
}

export interface RawExtractedQuestion {
  sectionNum: number;
  subLabel: string;
  page: number;
  prompt: string;
  audioCode?: string | null;
  hasImage?: boolean;
  options: string[];
}

const CHAPTER_TITLES: Record<number, { titleJp: string; titleId: string }> = {
  0: { titleJp: '教室のことば', titleId: 'Kata-kata di Ruang Kelas' },
  1: { titleJp: 'おはようございます', titleId: 'Salam di sekitar kita' },
  2: { titleJp: 'よろしくおねがいします', titleId: 'Perkenalan diri' },
  3: { titleJp: 'これ、何ですか？', titleId: 'Benda di sekitar & kepemilikan' },
  4: { titleJp: '今、何時ですか？', titleId: 'Waktu, hari & kegiatan harian' },
  5: { titleJp: 'どこに行きますか？', titleId: 'Tempat, transportasi & arah' },
  6: { titleJp: 'いっしょに行きませんか？', titleId: 'Ajakan & rencana bersama' },
  7: { titleJp: 'かぞくは 4人です', titleId: 'Keluarga & tempat tinggal' },
  8: { titleJp: 'きのう、どこに行きましたか？', titleId: 'Pengalaman & akhir pekan' },
  9: { titleJp: '日本語が わかりますか？', titleId: 'Bahasa, hobi & kemampuan' },
  10: { titleJp: 'この近くに 病院は ありますか？', titleId: 'Fasilitas kota & letak benda' },
  11: { titleJp: 'いくらですか？', titleId: 'Berbelanja & harga barang' },
  12: { titleJp: '何を 食べますか？', titleId: 'Makanan, minuman & pesanan' },
  13: { titleJp: '仕事は どうですか？', titleId: 'Pekerjaan & tempat kerja' },
  14: { titleJp: '休みの日、何を しますか？', titleId: 'Aktivitas hari libur' },
  15: { titleJp: 'ちょっと お願いが あります', titleId: 'Meminta izin & bantuan' },
  16: { titleJp: 'あしたは 雨ですか？', titleId: 'Cuaca, musim & pakaian' },
  17: { titleJp: 'どうしましたか？', titleId: 'Kesehatan & gejala sakit' },
  18: { titleJp: '日本での 生活は どうですか？', titleId: 'Kehidupan di Jepang & masa depan' },
};

export const IRODORI_A1_RENSHUU_CHAPTERS: IrodoriRenshuuChapterMeta[] = Array.from(
  { length: 19 },
  (_, idx) => {
    const meta = CHAPTER_TITLES[idx];
    const pad = String(idx).padStart(2, '0');
    return {
      chapter: idx,
      labelJp: idx === 0 ? '教室' : `第${idx}課`,
      titleJp: meta.titleJp,
      titleId: meta.titleId,
      pdfUrl:
        idx === 0
          ? '/materials/irodori/A1/renshuu/kata-ruang-kelas.pdf'
          : `/materials/irodori/A1/renshuu/bab-${pad}.pdf`,
      pdfFileName: idx === 0 ? 'TP(A1) Kata-kata di ruang kelas.pdf' : `TP(A1) Bab${idx}.pdf`,
    };
  },
);

export function resolveRenshuuAudioTrack(audioCode?: string | null): IrodoriL01Track | null {
  if (!audioCode) return null;
  const match = audioCode.match(/X(\d{2})-(\d{2})/i);
  if (!match) return null;
  const chap = match[1];
  const num = match[2];
  if (chap === '01') {
    return IRODORI_A1_L01_TRACK_BY_CODE[`01-${num}`] || null;
  }
  return null;
}

export function buildSyncedQuestionsForChapter(
  chapter: number,
  rawList: RawExtractedQuestion[],
  sectionTitles: Record<number, string>,
): IrodoriRenshuuQuestion[] {
  const sectionCounters = new Map<number, number>();
  return rawList.map((raw) => {
    const secIdx = sectionCounters.get(raw.sectionNum) ?? 0;
    sectionCounters.set(raw.sectionNum, secIdx + 1);
    const correctIndices = getExpectedAnswerIndices(chapter, raw.sectionNum, secIdx);
    const safeOptions =
      raw.options && raw.options.length >= 2
        ? raw.options
        : ['Pilihan A (Lihat PDF)', 'Pilihan B (Lihat PDF)', 'Pilihan C (Lihat PDF)'];
    return {
      id: `irodori-a1-renshuu-ch${String(chapter).padStart(2, '0')}-s${raw.sectionNum}-${secIdx + 1}`,
      chapter,
      sectionNum: raw.sectionNum,
      sectionTitle: sectionTitles[raw.sectionNum] || `Bagian ${raw.sectionNum}`,
      subLabel: raw.subLabel,
      page: raw.page,
      promptJp: raw.prompt,
      audioCode: raw.audioCode ?? null,
      hasImage: Boolean(raw.hasImage),
      options: safeOptions,
      correctIndices,
    };
  });
}

export function formatAnswerLetters(indices: number[]): string {
  const letters: AnswerLetter[] = ['a', 'b', 'c', 'd'];
  return indices.map((i) => letters[i]?.toUpperCase() || String(i + 1)).join(' / ');
}

export function indexToAnswerLetter(idx: number): AnswerLetter {
  const letters: AnswerLetter[] = ['a', 'b', 'c', 'd'];
  return letters[idx] || 'a';
}

export { LETTER_TO_INDEX };
