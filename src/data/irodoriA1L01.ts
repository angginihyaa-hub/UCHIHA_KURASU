/**
 * Manifest Resmi & Pemetaan Exact Halaman ↔ Audio
 * Bab 1 (第１課：おはようございます) — いろどり 入門 (A1)
 *
 * Aturan Mutlak:
 * - PDF 100% asli: `/materials/irodori/A1/L01/Bab%201.pdf` (18 halaman: L1-1 s/d L1-18)
 * - Audio 100% asli: 35 file `.mp3` dari `X_audio_L01.zip` (`01-01` s/d `01-35`) tanpa ubah nama,
 *   tanpa TTS, tanpa re-encode, dan tanpa auto-play.
 */

export interface IrodoriL01Track {
  /** Kode trek resmi '01-01' s/d '01-35' */
  code: string;
  /** Nomor urut 1..35 */
  trackNumber: number;
  /** Nama file asli dari X_audio_L01.zip (tidak diubah) */
  fileName: string;
  /** Judul ringkas trek untuk UI */
  label: string;
  /** Jenis aktivitas trek */
  kind: 'kiku' | 'hanasu' | 'hiragana';
  /** URL utama (percent-encoded aman untuk tanda '[' dan ']') */
  audioUrl: string;
  /** Daftar kandidat URL auto-detect anti-404 */
  candidateUrls: string[];
}

export interface IrodoriL01Section {
  id: string;
  titleJp: string;
  subtitleId: string;
  pageRangeLabel: string;
  startPage: number;
  endPage: number;
}

export interface IrodoriL01PageTrackLink {
  code: string;
  role: 'primary' | 'repeat' | 'script-ref';
  badgeLabel?: string;
}

export interface IrodoriL01PageMap {
  /** Nomor halaman PDF 1..18 */
  page: number;
  /** Kode halaman resmi buku 'L1-1' s/d 'L1-18' */
  pageCode: string;
  /** ID bagian (section) */
  sectionId: string;
  /** Judul bagian pada halaman ini */
  sectionTitleJp: string;
  /** Deskripsi aktivitas halaman */
  activityNoteId: string;
  /** Trek utama & ulang yang terhubung langsung ke halaman ini */
  tracks: IrodoriL01PageTrackLink[];
  /** Khusus halaman 聴解スクリプト (L1-11..L1-13): daftar lengkap referensi skrip Bab 1 */
  allScriptRefCodes?: string[];
}

export const IRODORI_A1_L01_PDF_FILE_NAME = 'Bab 1.pdf';
export const IRODORI_A1_L01_PDF_URL = '/materials/irodori/A1/L01/Bab%201.pdf';

export const IRODORI_A1_L01_PDF_CANDIDATES: readonly string[] = [
  '/materials/irodori/A1/L01/Bab%201.pdf',
  '/materials/irodori/A1/L01/Bab 1.pdf',
  '/materials/irodori/A1/Bab%201.pdf',
] as const;

/**
 * Menghasilkan daftar kandidat path untuk auto-detect lokasi file audio `.mp3`
 * tanpa pernah mengarang nama file yang berbeda dari `X_audio_L01.zip`.
 */
export function buildL01AudioCandidateUrls(fileName: string): string[] {
  const encoded = encodeURIComponent(fileName);
  return [
    `/materials/irodori/A1/L01/audio/${encoded}`,
    `/materials/irodori/A1/L01/audio/${fileName}`,
    `/materials/irodori/A1/L01/X_audio_L01/${encoded}`,
    `/materials/irodori/A1/L01/audio/X_audio_L01/${encoded}`,
    `/materials/irodori/A1/L01/${encoded}`,
  ];
}

const RAW_L01_TRACK_DEFS: ReadonlyArray<{
  code: string;
  fileName: string;
  label: string;
  kind: 'kiku' | 'hanasu' | 'hiragana';
}> = [
  { code: '01-01', fileName: 'X_[01-01]_kiku.mp3', label: '1. こんにちは · ききましょう (Pengantar)', kind: 'kiku' },
  { code: '01-02', fileName: 'X_[01-02]_kiku1.mp3', label: '1. こんにちは · ききましょう ①', kind: 'kiku' },
  { code: '01-03', fileName: 'X_[01-03]_kiku2.mp3', label: '1. こんにちは · ききましょう ②', kind: 'kiku' },
  { code: '01-04', fileName: 'X_[01-04]_kiku3.mp3', label: '1. こんにちは · ききましょう ③', kind: 'kiku' },
  { code: '01-05', fileName: 'X_[01-05]_kiku4.mp3', label: '1. こんにちは · ききましょう ④', kind: 'kiku' },
  { code: '01-06', fileName: 'X_[01-06]_hanasu1-1.mp3', label: '1. こんにちは · はなしましょう 1-1', kind: 'hanasu' },
  { code: '01-07', fileName: 'X_[01-07]_hanasu1-2.mp3', label: '1. こんにちは · はなしましょう 1-2', kind: 'hanasu' },
  { code: '01-08', fileName: 'X_[01-08]_hanasu2.mp3', label: '1. こんにちは · はなしましょう 2', kind: 'hanasu' },
  { code: '01-09', fileName: 'X_[01-09]_hanasu3.mp3', label: '1. こんにちは · はなしましょう 3', kind: 'hanasu' },
  { code: '01-10', fileName: 'X_[01-10]_kiku1.mp3', label: '2. お先に失礼します · ききましょう ①', kind: 'kiku' },
  { code: '01-11', fileName: 'X_[01-11]_kiku2.mp3', label: '2. お先に失礼します · ききましょう ②', kind: 'kiku' },
  { code: '01-12', fileName: 'X_[01-12]_kiku3.mp3', label: '2. お先に失礼します · ききましょう ③', kind: 'kiku' },
  { code: '01-13', fileName: 'X_[01-13]_kiku4.mp3', label: '2. お先に失礼します · ききましょう ④', kind: 'kiku' },
  { code: '01-14', fileName: 'X_[01-14]_hanasu1-1.mp3', label: '2. お先に失礼します · はなしましょう 1-1', kind: 'hanasu' },
  { code: '01-15', fileName: 'X_[01-15]_hanasu1-2.mp3', label: '2. お先に失礼します · はなしましょう 1-2', kind: 'hanasu' },
  { code: '01-16', fileName: 'X_[01-16]_hanasu2.mp3', label: '2. お先に失礼します · はなしましょう 2', kind: 'hanasu' },
  { code: '01-17', fileName: 'X_[01-17]_hanasu3.mp3', label: '2. お先に失礼します · はなしましょう 3', kind: 'hanasu' },
  { code: '01-18', fileName: 'X_[01-18]_kiku1.mp3', label: '3. ありがとうございます · ききましょう ①', kind: 'kiku' },
  { code: '01-19', fileName: 'X_[01-19]_kiku2.mp3', label: '3. ありがとうございます · ききましょう ②', kind: 'kiku' },
  { code: '01-20', fileName: 'X_[01-20]_kiku3.mp3', label: '3. ありがとうございます · ききましょう ③', kind: 'kiku' },
  { code: '01-21', fileName: 'X_[01-21]_kiku4.mp3', label: '3. ありがとうございます · ききましょう ④', kind: 'kiku' },
  { code: '01-22', fileName: 'X_[01-22]_kiku5.mp3', label: '3. ありがとうございます · ききましょう ⑤', kind: 'kiku' },
  { code: '01-23', fileName: 'X_[01-23]_kiku6.mp3', label: '3. ありがとうございます · ききましょう ⑥', kind: 'kiku' },
  { code: '01-24', fileName: 'X_[01-24]_kiku7.mp3', label: '3. ありがとうございます · ききましょう ⑦', kind: 'kiku' },
  { code: '01-25', fileName: 'X_[01-25]_kiku8.mp3', label: '3. ありがとうございます · ききましょう ⑧', kind: 'kiku' },
  { code: '01-26', fileName: 'X_[01-26]_hanasu1-1.mp3', label: '3. ありがとうございます · はなしましょう 1-1', kind: 'hanasu' },
  { code: '01-27', fileName: 'X_[01-27]_hanasu1-2.mp3', label: '3. ありがとうございます · はなしましょう 1-2', kind: 'hanasu' },
  { code: '01-28', fileName: 'X_[01-28]_hanasu1-3.mp3', label: '3. ありがとうございます · はなしましょう 1-3', kind: 'hanasu' },
  { code: '01-29', fileName: 'X_[01-29]_hanasu2.mp3', label: '3. ありがとうございます · はなしましょう 2', kind: 'hanasu' },
  { code: '01-30', fileName: 'X_[01-30]_hiragana1.mp3', label: 'ひらがなのことば ①', kind: 'hiragana' },
  { code: '01-31', fileName: 'X_[01-31]_hiragana2.mp3', label: 'ひらがなのことば ②', kind: 'hiragana' },
  { code: '01-32', fileName: 'X_[01-32]_hiragana3.mp3', label: 'ひらがなのことば ③', kind: 'hiragana' },
  { code: '01-33', fileName: 'X_[01-33]_hiragana4.mp3', label: 'ひらがなのことば ④', kind: 'hiragana' },
  { code: '01-34', fileName: 'X_[01-34]_hiragana_nobasu.mp3', label: 'ひらがな · のばす音 (Bunyi Panjang / Nobasu)', kind: 'hiragana' },
  { code: '01-35', fileName: 'X_[01-35]_hiragana_tsumaru.mp3', label: 'ひらがな · つまる音 (Konsonan Rangkap / Tsumaru)', kind: 'hiragana' },
];

export const IRODORI_A1_L01_TRACKS: IrodoriL01Track[] = RAW_L01_TRACK_DEFS.map((def, idx) => {
  const candidateUrls = buildL01AudioCandidateUrls(def.fileName);
  return {
    code: def.code,
    trackNumber: idx + 1,
    fileName: def.fileName,
    label: def.label,
    kind: def.kind,
    audioUrl: candidateUrls[0],
    candidateUrls,
  };
});

export const IRODORI_A1_L01_TRACK_BY_CODE: Record<string, IrodoriL01Track> = Object.fromEntries(
  IRODORI_A1_L01_TRACKS.map((t) => [t.code, t]),
);

export const IRODORI_A1_L01_SECTIONS: IrodoriL01Section[] = [
  {
    id: 'sec-1',
    titleJp: '1. こんにちは',
    subtitleId: 'Menyapa orang yang ditemui',
    pageRangeLabel: 'L1-1 – L1-3',
    startPage: 1,
    endPage: 3,
  },
  {
    id: 'sec-2',
    titleJp: '2. お先に失礼します',
    subtitleId: 'Salam saat datang & pulang kerja/kelas',
    pageRangeLabel: 'L1-4 – L1-5',
    startPage: 4,
    endPage: 5,
  },
  {
    id: 'sec-3',
    titleJp: '3. ありがとうございます',
    subtitleId: 'Ungkapan terima kasih & maaf',
    pageRangeLabel: 'L1-6 – L1-8',
    startPage: 6,
    endPage: 8,
  },
  {
    id: 'sec-4',
    titleJp: '4. メッセージスタンプ',
    subtitleId: 'Membaca stiker pesan singkat (tanpa audio)',
    pageRangeLabel: 'L1-9 – L1-10',
    startPage: 9,
    endPage: 10,
  },
  {
    id: 'sec-5',
    titleJp: '聴解スクリプト',
    subtitleId: 'Skrip menyimak Bab 1 (referensi trek Chōkai)',
    pageRangeLabel: 'L1-11 – L1-13',
    startPage: 11,
    endPage: 13,
  },
  {
    id: 'sec-6',
    titleJp: 'ひらがなのことば',
    subtitleId: 'Membaca kosakata Hiragana, Nobasu & Tsumaru',
    pageRangeLabel: 'L1-14 – L1-16',
    startPage: 14,
    endPage: 16,
  },
  {
    id: 'sec-7',
    titleJp: '日本の生活 TIPS',
    subtitleId: 'Tips budaya & kebiasaan salam di Jepang (tanpa audio)',
    pageRangeLabel: 'L1-17 – L1-18',
    startPage: 17,
    endPage: 18,
  },
];

const ALL_CHOKAI_SCRIPT_CODES = [
  '01-02',
  '01-03',
  '01-04',
  '01-05',
  '01-10',
  '01-11',
  '01-12',
  '01-13',
  '01-18',
  '01-19',
  '01-20',
  '01-21',
  '01-22',
  '01-23',
  '01-24',
  '01-25',
];

function primaryLinks(codes: string[]): IrodoriL01PageTrackLink[] {
  return codes.map((code) => ({ code, role: 'primary' }));
}

function repeatLinks(codes: string[], fromPageCode: string): IrodoriL01PageTrackLink[] {
  return codes.map((code) => ({
    code,
    role: 'repeat',
    badgeLabel: `Ulang ${fromPageCode}`,
  }));
}

function scriptRefLinks(codes: string[]): IrodoriL01PageTrackLink[] {
  return codes.map((code) => ({
    code,
    role: 'script-ref',
    badgeLabel: 'Ref. Skrip',
  }));
}

/**
 * Pemetaan Exact 18 Halaman Bab 1 (`L1-1` s/d `L1-18`) ↔ 35 Trek Audio (`01-01` s/d `01-35`).
 */
export const IRODORI_A1_L01_PAGES: IrodoriL01PageMap[] = [
  {
    page: 1,
    pageCode: 'L1-1',
    sectionId: 'sec-1',
    sectionTitleJp: '1. こんにちは',
    activityNoteId: 'Pengantar Bab 1 & menyimak salam dasar (Trek 01-01).',
    tracks: primaryLinks(['01-01']),
  },
  {
    page: 2,
    pageCode: 'L1-2',
    sectionId: 'sec-1',
    sectionTitleJp: '1. こんにちは',
    activityNoteId: 'Menyimak 4 percakapan salam sesuai waktu (Trek 01-02 s/d 01-05).',
    tracks: primaryLinks(['01-02', '01-03', '01-04', '01-05']),
  },
  {
    page: 3,
    pageCode: 'L1-3',
    sectionId: 'sec-1',
    sectionTitleJp: '1. こんにちは',
    activityNoteId: 'Latihan mengucapkan & bermain peran salam (Trek 01-06 s/d 01-09).',
    tracks: primaryLinks(['01-06', '01-07', '01-08', '01-09']),
  },
  {
    page: 4,
    pageCode: 'L1-4',
    sectionId: 'sec-2',
    sectionTitleJp: '2. お先に失礼します',
    activityNoteId: 'Menyimak salam di tempat kerja & saat berpisah (Trek 01-10 s/d 01-13).',
    tracks: primaryLinks(['01-10', '01-11', '01-12', '01-13']),
  },
  {
    page: 5,
    pageCode: 'L1-5',
    sectionId: 'sec-2',
    sectionTitleJp: '2. お先に失礼します',
    activityNoteId:
      'Simak ulang Trek 01-10 s/d 01-13 serta latihan berbicara Trek 01-14 s/d 01-17.',
    tracks: [
      ...repeatLinks(['01-10', '01-11', '01-12', '01-13'], 'L1-4'),
      ...primaryLinks(['01-14', '01-15', '01-16', '01-17']),
    ],
  },
  {
    page: 6,
    pageCode: 'L1-6',
    sectionId: 'sec-3',
    sectionTitleJp: '3. ありがとうございます',
    activityNoteId: 'Menyimak situasi ungkapan terima kasih & maaf bagian 1 (Trek 01-18 s/d 01-22).',
    tracks: primaryLinks(['01-18', '01-19', '01-20', '01-21', '01-22']),
  },
  {
    page: 7,
    pageCode: 'L1-7',
    sectionId: 'sec-3',
    sectionTitleJp: '3. ありがとうございます',
    activityNoteId:
      'Simak ulang Trek 01-18 s/d 01-22 serta lanjutan menyimak Trek 01-23 s/d 01-25.',
    tracks: [
      ...repeatLinks(['01-18', '01-19', '01-20', '01-21', '01-22'], 'L1-6'),
      ...primaryLinks(['01-23', '01-24', '01-25']),
    ],
  },
  {
    page: 8,
    pageCode: 'L1-8',
    sectionId: 'sec-3',
    sectionTitleJp: '3. ありがとうございます',
    activityNoteId:
      'Simak ulang Trek 01-23 s/d 01-25 serta latihan pengucapan Trek 01-26 s/d 01-29.',
    tracks: [
      ...repeatLinks(['01-23', '01-24', '01-25'], 'L1-7'),
      ...primaryLinks(['01-26', '01-27', '01-28', '01-29']),
    ],
  },
  {
    page: 9,
    pageCode: 'L1-9',
    sectionId: 'sec-4',
    sectionTitleJp: '4. メッセージスタンプ',
    activityNoteId: 'Membaca arti stiker pesan singkat Bahasa Jepang bagian 1 (tanpa audio).',
    tracks: [],
  },
  {
    page: 10,
    pageCode: 'L1-10',
    sectionId: 'sec-4',
    sectionTitleJp: '4. メッセージスタンプ',
    activityNoteId: 'Memilih stiker balasan pesan yang tepat bagian 2 (tanpa audio).',
    tracks: [],
  },
  {
    page: 11,
    pageCode: 'L1-11',
    sectionId: 'sec-5',
    sectionTitleJp: '聴解スクリプト',
    activityNoteId:
      'Skrip Chōkai Bagian 1 & 2 (referensi trek 01-02 s/d 01-05 dan 01-10 s/d 01-13).',
    tracks: scriptRefLinks([
      '01-02',
      '01-03',
      '01-04',
      '01-05',
      '01-10',
      '01-11',
      '01-12',
      '01-13',
    ]),
    allScriptRefCodes: ALL_CHOKAI_SCRIPT_CODES,
  },
  {
    page: 12,
    pageCode: 'L1-12',
    sectionId: 'sec-5',
    sectionTitleJp: '聴解スクリプト',
    activityNoteId: 'Skrip Chōkai Bagian 3 awal (referensi trek 01-18 s/d 01-22).',
    tracks: scriptRefLinks(['01-18', '01-19', '01-20', '01-21', '01-22']),
    allScriptRefCodes: ALL_CHOKAI_SCRIPT_CODES,
  },
  {
    page: 13,
    pageCode: 'L1-13',
    sectionId: 'sec-5',
    sectionTitleJp: '聴解スクリプト',
    activityNoteId: 'Skrip Chōkai Bagian 3 lanjutan (referensi trek 01-23 s/d 01-25).',
    tracks: scriptRefLinks(['01-23', '01-24', '01-25']),
    allScriptRefCodes: ALL_CHOKAI_SCRIPT_CODES,
  },
  {
    page: 14,
    pageCode: 'L1-14',
    sectionId: 'sec-6',
    sectionTitleJp: 'ひらがなのことば',
    activityNoteId: 'Menyimak & membaca kosakata Hiragana (Trek 01-30 s/d 01-33).',
    tracks: primaryLinks(['01-30', '01-31', '01-32', '01-33']),
  },
  {
    page: 15,
    pageCode: 'L1-15',
    sectionId: 'sec-6',
    sectionTitleJp: 'ひらがなのことば',
    activityNoteId: 'Latihan mengenali & mencocokkan kata Hiragana (tanpa audio).',
    tracks: [],
  },
  {
    page: 16,
    pageCode: 'L1-16',
    sectionId: 'sec-6',
    sectionTitleJp: 'ひらがなのことば',
    activityNoteId:
      'Bunyi panjang (01-34 nobasu) & konsonan rangkap kecil っ (01-35 tsumaru).',
    tracks: primaryLinks(['01-34', '01-35']),
  },
  {
    page: 17,
    pageCode: 'L1-17',
    sectionId: 'sec-7',
    sectionTitleJp: '日本の生活 TIPS',
    activityNoteId: 'Tips kehidupan & budaya salam di Jepang bagian 1 (tanpa audio).',
    tracks: [],
  },
  {
    page: 18,
    pageCode: 'L1-18',
    sectionId: 'sec-7',
    sectionTitleJp: '日本の生活 TIPS',
    activityNoteId: 'Tips kehidupan & budaya salam di Jepang bagian 2 & Can-do check (tanpa audio).',
    tracks: [],
  },
];

/**
 * Memeriksa kandidat URL aset statis di browser tanpa tertipu SPA HTML fallback.
 */
export async function resolveStaticAssetUrl(
  candidates: readonly string[],
  expectedKind: 'pdf' | 'audio',
): Promise<{ ok: boolean; resolvedUrl: string | null }> {
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
      if (!res.ok) continue;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) continue;
      if (expectedKind === 'pdf' && (ct.includes('pdf') || ct.includes('octet-stream') || !ct)) {
        return { ok: true, resolvedUrl: url };
      }
      if (
        expectedKind === 'audio' &&
        (ct.includes('audio') || ct.includes('mpeg') || ct.includes('octet-stream') || !ct)
      ) {
        return { ok: true, resolvedUrl: url };
      }
    } catch {
      // Lanjut cek kandidat berikutnya
    }
  }
  return { ok: false, resolvedUrl: null };
}
