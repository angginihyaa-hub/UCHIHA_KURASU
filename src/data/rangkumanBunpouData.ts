export type BunpouGroupId =
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'F'
  | 'G'
  | 'H'
  | 'I'
  | 'J'
  | 'K'
  | 'L'
  | 'M'
  | 'N'
  | 'O'
  | 'STANDALONE';

export interface BunpouExample {
  jp: string;
  id: string;
}

export interface BunpouPattern {
  /** Nomor asli 1..64 */
  number: number;
  /** Kode dua digit '01'..'64' */
  code: string;
  groupId: BunpouGroupId;
  groupLabel: string;
  titleJp: string;
  formula: string;
  meaning: string;
  explanation: string;
  examples: BunpouExample[];
  /** Mini-callout nuansa langsung di kartu (mis. No. 17 & No. 46) */
  nuanceCallout?: string;
}

export interface NuanceTableBlock {
  kind: 'table';
  title: string;
  headers: [string, string, string] | [string, string, string, string];
  rows: Array<string[]>;
}

export interface NuancePointItem {
  label: string;
  description: string;
  isWarning?: boolean;
}

export interface NuancePointsBlock {
  kind: 'points';
  title: string;
  intro?: string;
  points: NuancePointItem[];
}

export type GroupNuanceBlock = NuanceTableBlock | NuancePointsBlock;

export interface BunpouGroupMeta {
  id: BunpouGroupId;
  shortLabel: string;
  title: string;
  subtitle: string;
  patternNumbers: number[];
  nuance?: GroupNuanceBlock;
}

export interface VerbConjugationRow {
  formName: string;
  group1: string;
  group2: string;
  group3: string;
  usedInDisplay: string;
  usedInNumbers: number[];
}

export const BUNPOU_GROUPS: BunpouGroupMeta[] = [
  {
    id: 'A',
    shortLabel: 'Kelompok A',
    title: 'Kelompok A: Aspek Waktu (Baru Saja, Sudah, Belum, Masih)',
    subtitle: 'Membedakan kondisi baru selesai, sudah tuntas, belum dilakukan, dan masih berlangsung.',
    patternNumbers: [1, 27, 28, 29],
    nuance: {
      kind: 'table',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok A (01, 27, 28, 29)',
      headers: ['Pola', 'Fokus Makna', 'Nuansa Utama'],
      rows: [
        [
          '01. 〜たばかりです',
          'Baru saja selesai',
          'Subjektif — terasa baru menurut pembicara, meski rentang waktu aslinya bisa cukup lama.',
        ],
        [
          '27. もう〜ました',
          'Sudah selesai',
          'Fakta netral — tidak menekankan "baru saja" (bisa sudah selesai sejak lama).',
        ],
        [
          '28. まだ〜ていません',
          'Belum terjadi',
          'Kebalikan もう — belum dilakukan hingga saat ini.',
        ],
        [
          '29. まだ〜ています',
          'Masih berlangsung',
          'Aksi/keadaan belum berhenti dan terus berjalan saat ini.',
        ],
      ],
    },
  },
  {
    id: 'B',
    shortLabel: 'Kelompok B',
    title: 'Kelompok B: Sedang Berlangsung, Kebiasaan Lampau, Hasil Persiapan & Keadaan Tetap',
    subtitle: 'Variasi bentuk ています/ていました, modifikasi 人, hasil persiapan てあります, dan kondisi まま.',
    patternNumbers: [26, 4, 7, 47, 53],
    nuance: {
      kind: 'table',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok B (26, 04, 07, 47, 53)',
      headers: ['Pola', 'Fokus', 'Catatan Penting'],
      rows: [
        [
          '26. 〜ています / KB + 中',
          'Aksi berlangsung sekarang',
          'KB + 中 terasa lebih ringkas & resmi/tertulis, khusus KB aksi Kelompok 3.',
        ],
        [
          '04. 〜ていました',
          'Berlangsung / rutin di masa lalu',
          'Menekankan durasi atau kebiasaan di waktu lampau.',
        ],
        [
          '07. 〜ている人',
          'Menjelaskan ciri orang',
          'Mencakup aksi sedang berjalan maupun hasil kondisi pakaian/aksesori yang melekat.',
        ],
        [
          '47. 〜てあります',
          'Hasil persiapan sengaja',
          'Fokus pada benda hasil tindakan transitif (〜が), bukan pelaku aksinya.',
        ],
        [
          '53. 〜た / ないまま',
          'Kondisi tidak diubah',
          'Sering memberi nuansa "dibiarkan begitu saja", terburu-buru, lupa, atau tidak wajar.',
        ],
      ],
    },
  },
  {
    id: 'C',
    shortLabel: 'Kelompok C',
    title: 'Kelompok C: Mengungkapkan Alasan & Penyebab',
    subtitle: 'Memilih penghubung sebab sesuai tingkat kesopanan, jumlah alasan, dan kemampuan.',
    patternNumbers: [5, 10, 9, 22, 21],
    nuance: {
      kind: 'table',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok C (05, 10, 09, 22, 21)',
      headers: ['Pola', 'Jumlah Alasan', 'Nuansa & Kesesuaian'],
      rows: [
        [
          '05. 〜から / だから',
          '1 alasan utama',
          'Subjektif & langsung — cocok untuk percakapan akrab, opini, perintah, atau ajakan.',
        ],
        [
          '10. 〜ので / なので',
          '1 alasan utama',
          'Objektif, lembut, sopan — ideal untuk izin, permohonan maaf, dan situasi formal.',
        ],
        [
          '09. 〜し / だし',
          '2+ alasan (atau 1 implisit)',
          'Akumulasi alasan dengan nada percakapan santai; sering dipakai saat menjelaskan kelebihan/kekurangan.',
        ],
        [
          '22. KK Potensial + し',
          '2+ hal yang bisa dilakukan',
          'Varian spesifik dari 〜し untuk mempromosikan/merinci keunggulan atau fasilitas.',
        ],
        [
          '21. KK Potensial て / なくて',
          '1 sebab kemampuan',
          'Menghubungkan sebab langsung dengan perasaan/hasil spontan; tidak cocok diikuti perintah atau ajakan keras.',
        ],
      ],
    },
  },
  {
    id: 'D',
    shortLabel: 'Kelompok D',
    title: 'Kelompok D: Menggabungkan Kegiatan, Urutan, Bersamaan & Cara',
    subtitle: 'Merangkai dua aktivitas: berurutan, selesai tuntas dulu, serentak, cara, atau contoh acak.',
    patternNumbers: [3, 15, 35, 12, 33],
    nuance: {
      kind: 'table',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok D (03, 15, 35, 12, 33)',
      headers: ['Pola', 'Hubungan A dan B', 'Kapan Dipakai?'],
      rows: [
        [
          '03. 〜て / くて / で',
          'Berurutan / setara',
          'Penggabungan umum ("dan", "lalu") tanpa tekanan khusus.',
        ],
        [
          '15. 〜てから',
          'A selesai tuntas → baru B',
          'Menekankan prosedur/urutan wajib ("sesudah A beres, baru B").',
        ],
        [
          '35. 〜ながら',
          'A dan B bersamaan',
          'Dua aksi serentak oleh satu orang (fokus utama pada B).',
        ],
        [
          '12. 〜て / 〜ないで',
          'Cara / kondisi saat B',
          'Menjelaskan "dengan cara A" atau "tanpa A" ketika mengerjakan B.',
        ],
        [
          '33. 〜たりして',
          'Contoh aktivitas acak',
          'Urutan waktu tidak penting; hanya mengambil sebagian contoh kegiatan.',
        ],
      ],
    },
  },
  {
    id: 'E',
    shortLabel: 'Kelompok E',
    title: 'Kelompok E: Pertentangan & Kondisi Apapun ("Tetapi", "Meskipun", "...pun")',
    subtitle: 'Menyatakan kontras ringan, konsesif tetap teguh, dan cakupan tak terbatas.',
    patternNumbers: [6, 58, 49],
    nuance: {
      kind: 'points',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok E (06, 58, 49)',
      points: [
        {
          label: '06. 〜けど',
          description: 'Menghubungkan dua fakta berlawanan yang sama-sama nyata (nada ringan/santai, mirip "tapi").',
        },
        {
          label: '58. 〜ても',
          description: 'Menekankan keteguhan/hasil tetap tidak berubah walaupun kondisinya berat atau berlawanan (bisa fakta maupun pengandaian "bahkan seandainya").',
        },
        {
          label: '49. Kata Tanya + 〜ても',
          description: 'Memperluas 〜ても ke semua kemungkinan tanpa terkecuali ("siapa/di mana/berapa pun").',
        },
      ],
    },
  },
  {
    id: 'F',
    shortLabel: 'Kelompok F',
    title: 'Kelompok F: Penekanan, Pemberian/Permintaan Penjelasan & Tanya Kasual',
    subtitle: 'Partikel penegasan informasi baru vs menjelaskan latar belakang sopan vs tanya kasual.',
    patternNumbers: [8, 30, 41],
    nuance: {
      kind: 'points',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok F (08, 30, 41)',
      points: [
        {
          label: '08. 〜よ / だよ',
          description: 'Berfokus pada memberi tahu/menegaskan fakta baru kepada lawan bicara (satu arah).',
        },
        {
          label: '30. 〜んです / なんです',
          description: 'Berfokus pada menjelaskan latar belakang atau meminta penjelasan dalam konteks sopan sehari-hari (です).',
        },
        {
          label: '41. 〜の？',
          description: 'Memiliki fungsi penjelasan yang sama seperti 〜んですか？, tetapi khusus versi santai/akrab (tidak sopan untuk atasan/orang asing).',
        },
      ],
    },
  },
  {
    id: 'G',
    shortLabel: 'Kelompok G',
    title: 'Kelompok G: Kalimat Syarat, Pengandaian & Waktu ("Kalau" / "Saat")',
    subtitle: 'Membedakan topik pembicaraan なら, syarat/urutan たら, dan keterangan waktu 時.',
    patternNumbers: [13, 24, 23],
    nuance: {
      kind: 'table',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok G (13, 24, 23)',
      headers: ['Pola', 'Makna Utama', 'Nuansa Khas'],
      rows: [
        [
          '13. KB + なら',
          'Kalau mengenai topik X',
          'Merespons informasi/topik dari lawan bicara; tidak bergantung urutan waktu A lalu B.',
        ],
        [
          '24. 〜たら',
          'Kalau / seandainya / setelah',
          'Dapat dipakai untuk syarat belum pasti maupun aksi berurutan (A terjadi dulu, lalu B).',
        ],
        [
          '23. 〜時（とき）',
          'Pada saat / ketika',
          'Murni menerangkan kapan kejadian B berlangsung (tidak bernuansa pengandaian "seandainya").',
        ],
      ],
    },
  },
  {
    id: 'H',
    shortLabel: 'Kelompok H',
    title: 'Kelompok H: Meminta Saran, Menanyakan Prosedur & Memberi Saran',
    subtitle: 'Perbedaan bertanya 〜たらいいですか vs 〜ばいいですか dan anjuran 〜たほうがいいです.',
    patternNumbers: [18, 37, 19],
    nuance: {
      kind: 'points',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok H (18, 37, 19)',
      points: [
        {
          label: '18. 〜たらいいですか vs 37. 〜ばいいですか',
          description: 'Keduanya dipakai untuk bertanya/meminta arahan. Bedanya tipis: 〜たらいいですか terdengar lebih santai, personal, dan paling umum dipakai sehari-hari, sedangkan 〜ばいいですか terasa sedikit lebih netral/terstruktur (sering menanyakan prosedur baku atau aturan umum).',
        },
        {
          label: '19. 〜た / ないほうがいいです',
          description: 'Kebalikannya — berfungsi memberi saran/anjuran (bukan bertanya). Karena nadanya cukup tegas, hati-hati bila diucapkan langsung kepada atasan atau orang yang jauh lebih tua.',
        },
      ],
    },
  },
  {
    id: 'I',
    shortLabel: 'Kelompok I',
    title: 'Kelompok I: Larangan, Perintah & Permintaan Sopan',
    subtitle: 'Gradasi ketegasan dari imbauan sopan hingga larangan kasual dan perintah keras.',
    patternNumbers: [14, 55, 56],
    nuance: {
      kind: 'table',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok I (14, 55, 56)',
      headers: ['Pola', 'Tingkat Kekerasan', 'Situasi Pemakaian'],
      rows: [
        [
          '56. 〜ようにしてください',
          'Halus & sopan',
          'Mengingatkan kebiasaan baik, instruksi dokter/guru, layanan pelanggan.',
        ],
        [
          '14. 〜ちゃ / じゃだめです',
          'Akrab / kasual',
          'Larangan sehari-hari ke teman, adik, atau anak (bukan untuk situasi formal).',
        ],
        [
          '55. 命令形 / 〜な',
          'Sangat keras / kasar',
          'Situasi darurat, papan larangan, sorakan, atau dialog tegas; hindari di percakapan sopan.',
        ],
      ],
    },
  },
  {
    id: 'J',
    shortLabel: 'Kelompok J',
    title: 'Kelompok J: Keharusan ("Harus" dalam Percakapan Kasual)',
    subtitle: 'Variasi singkatan kasual untuk kewajiban dalam percakapan sehari-hari.',
    patternNumbers: [34, 38, 39],
    nuance: {
      kind: 'points',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok J (34, 38, 39)',
      intro: 'Ketiganya bermakna sama ("harus") dan sama-sama hanya untuk situasi kasual (teman, keluarga, atau bergumam sendiri; untuk situasi sopan gunakan 〜なければなりません).',
      points: [
        {
          label: '34. 〜なくちゃならない',
          description: 'Sedikit lebih panjang dan terasa agak lebih tegas/utuh.',
        },
        {
          label: '38. 〜なくちゃ',
          description: 'Lebih santai dan ringan (sering terdengar juga di kalangan remaja/keluarga).',
        },
        {
          label: '39. 〜なきゃ',
          description: 'Paling ringkas dan paling lazim dipakai sehari-hari di semua usia saat santai.',
        },
      ],
    },
  },
  {
    id: 'K',
    shortLabel: 'Kelompok K',
    title: 'Kelompok K: Kemampuan, Perubahan Kemampuan & Bentuk Pasif',
    subtitle: 'Membedakan potensial, proses menjadi bisa/tidak bisa, serta kalimat pasif.',
    patternNumbers: [16, 60, 57, 25],
    nuance: {
      kind: 'points',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok K (16, 60, 57, 25)',
      points: [
        {
          label: '16 vs 60 vs 57',
          description: '可能形 (16) hanya memotret keadaan kemampuan sekarang ("bisa"). 〜ようになりました (60) menekankan proses perkembangan ("tadinya tidak bisa → jadi bisa"), dan 〜なくなります (57) menekankan hilangnya kemampuan/keinginan ("tadinya bisa/ingin → jadi tidak bisa/ingin").',
        },
        {
          label: 'Waspada Bentuk Sama (16 vs 25)',
          description: 'Untuk Kata Kerja Kelompok 2 (食べる → 食べられる, 見る → 見られる) dan 来る (来られる), bentuk Potensial (16) dan Pasif (25) tertulis sama persis. Bedakan lewat partikel & konteks: すしが食べられる (が, objek = bisa makan sushi) vs ケーキを弟に食べられた (に, pelaku = kue dimakan adik).',
          isWarning: true,
        },
      ],
    },
  },
  {
    id: 'L',
    shortLabel: 'Kelompok L',
    title: 'Kelompok L: Niat & Rencana',
    subtitle: 'Menyatakan rencana matang つもりです vs keputusan/kehendak 〜ようとおもいます.',
    patternNumbers: [20, 61],
    nuance: {
      kind: 'points',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok L (20, 61)',
      points: [
        {
          label: '20. 〜つもりです',
          description: 'Terasa lebih pasti, tegas, dan matang (sudah berupa tekad/rencana kuat).',
        },
        {
          label: '61. 〜ようとおもいます / 〜ようとおもっています',
          description: '〜ようとおもいます bernuansa keputusan spontan atau lebih lembut saat diucapkan. 〜ようとおもっています mirip dengan つもりです (rencana sudah disimpan lama), namun bunyinya lebih halus dan tidak sekaku つもりです.',
        },
      ],
    },
  },
  {
    id: 'M',
    shortLabel: 'Kelompok M',
    title: 'Kelompok M: Pembatasan ("Hanya" & "Tidak Hanya... Tetapi Juga")',
    subtitle: 'Nuansa kurang pada しか (+ negatif), fakta netral だけ, dan perluasan だけじゃなくて.',
    patternNumbers: [31, 32, 48],
    nuance: {
      kind: 'points',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok M (31, 32, 48)',
      points: [
        {
          label: '31. 〜しか (+ Negatif)',
          description: 'Selalu membawa nuansa emosi "kurang/sedikit/sayang sekali", dan mutlak harus diakhiri bentuk negatif.',
        },
        {
          label: '32. 〜だけ',
          description: 'Bersifat fakta netral ("cukup itu saja / sekadar itu") dan bebas diikuti bentuk positif maupun negatif.',
        },
        {
          label: '48. 〜だけじゃなくて、〜も',
          description: 'Merupakan pengembangan kebalikan dari だけ untuk menambahkan informasi ("bukan cuma A, melainkan B juga").',
        },
      ],
    },
  },
  {
    id: 'N',
    shortLabel: 'Kelompok N',
    title: 'Kelompok N: Tujuan, Harapan & Kegunaan ("Supaya", "Untuk", "Berguna Untuk")',
    subtitle: 'Kapan memakai ように, KB + のために, KK + ために, dan KK + のに.',
    patternNumbers: [40, 51, 52, 54],
    nuance: {
      kind: 'table',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok N (40, 51, 52, 54)',
      headers: ['Pola', 'Jenis Kata di Depan', 'Kunci Pembeda'],
      rows: [
        [
          '40. 〜ように',
          'KK Non-kehendak (potensial / なる / わかる) atau KK ない',
          'Fokus pada kondisi/kemampuan yang ingin tercapai; subjek boleh beda.',
        ],
        [
          '51. KB + のために',
          'Kata Benda + の',
          'Fokus pada siapa/apa yang diuntungkan oleh aksi tersebut.',
        ],
        [
          '52. KK + ために',
          'KK Kehendak (bentuk kamus positif)',
          'Fokus pada tujuan langsung yang dikontrol pelaku; subjek wajib sama.',
        ],
        [
          '54. KK + のに',
          'KK Bentuk Kamus',
          'Fokus pada fungsi/kegunaan/kecocokan alat atau benda (bukan usaha tujuan hidup).',
        ],
      ],
    },
  },
  {
    id: 'O',
    shortLabel: 'Kelompok O',
    title: 'Kelompok O: Memberi & Menerima Bantuan',
    subtitle: 'Sudut pandang pelaku dan arah kebaikan pada あげます, もらいます, dan くれました.',
    patternNumbers: [62, 63, 64],
    nuance: {
      kind: 'table',
      title: 'Perbedaan Penggunaan & Nuansa — Kelompok O (62, 63, 64)',
      headers: ['Pola', 'Subjek (は)', 'Arah Bantuan', 'Fokus Rasa / Nuansa'],
      rows: [
        [
          '62. 〜てあげます',
          'Pemberi (わたし)',
          'Saya → Orang lain',
          'Saya yang berbuat baik (hati-hati bila ke atasan).',
        ],
        [
          '63. 〜てもらいます',
          'Penerima (わたし)',
          'Orang lain → Saya',
          'Fokus saya yang menerima manfaat/bantuan (netral).',
        ],
        [
          '64. 〜てくれました',
          'Pemberi (先生, dll.)',
          'Orang lain → Saya',
          'Menekankan rasa terima kasih atas inisiatif kebaikan pemberi.',
        ],
      ],
    },
  },
  {
    id: 'STANDALONE',
    shortLabel: 'Berdiri Sendiri',
    title: 'Pola Berdiri Sendiri (11 Pola)',
    subtitle: 'Pola kalimat penting A2 yang berdiri sendiri di luar kelompok A–O (termasuk catatan nuansa pada No. 17 & No. 46).',
    patternNumbers: [2, 11, 17, 36, 42, 43, 44, 45, 46, 50, 59],
  },
];

export const BUNPOU_PATTERNS: BunpouPattern[] = [
  // ==================== KELOMPOK A ====================
  {
    number: 1,
    code: '01',
    groupId: 'A',
    groupLabel: 'Kelompok A',
    titleJp: 'KK Bentuk た + ばかりです',
    formula: 'Kata Kerja Bentuk た（Lampau Biasa）+ ばかりです / （Kasual: 〜たばかりだ）',
    meaning: 'Baru saja (selesai)...',
    explanation:
      'Menyatakan perasaan pembicara bahwa suatu tindakan baru saja selesai terjadi. Yang ditekankan adalah rasa subjektif pembicara (bisa benar-benar beberapa menit lalu, atau bahkan bulan lalu bila masih terasa baru, misalnya baru pindah ke Jepang). Bentuk kasualnya: 〜たばかりだ.',
    examples: [
      { jp: '今、ごはんを食べたばかりです。', id: 'Baru saja selesai makan nasi.' },
      { jp: '先月、日本に来たばかりです。', id: 'Baru saja datang ke Jepang bulan lalu.' },
    ],
  },
  {
    number: 27,
    code: '27',
    groupId: 'A',
    groupLabel: 'Kelompok A',
    titleJp: 'もう + KK Bentuk ました（た）',
    formula: 'もう + Kata Kerja Bentuk Lampau（〜ました / 〜た）',
    meaning: 'Sudah (selesai melakukan)...',
    explanation:
      'Menyatakan bahwa suatu kegiatan telah tuntas dilakukan hingga waktu sekarang. Bila dipakai dalam kalimat tanya (もう〜ましたか), jawaban positifnya adalah はい、もうしました, dan jawaban negatifnya memakai いいえ、まだです atau いいえ、まだ〜ていません.',
    examples: [
      { jp: 'もう、ひるごはんを食べました。', id: 'Sudah makan siang.' },
      { jp: 'もう、しゅくだいをしましたか。', id: 'Apakah sudah mengerjakan PR?' },
    ],
  },
  {
    number: 28,
    code: '28',
    groupId: 'A',
    groupLabel: 'Kelompok A',
    titleJp: 'まだ + KK Bentuk ていません',
    formula: 'まだ + Kata Kerja Bentuk ていません / （Kasual: まだ〜ていない）',
    meaning: 'Belum (melakukan)...',
    explanation:
      'Pasangan negatif dari もう〜ました. Menyatakan bahwa hingga saat berbicara, tindakan tersebut belum selesai atau belum dilakukan (namun mungkin akan dilakukan nanti). Bentuk kasualnya: まだ〜ていない.',
    examples: [
      { jp: 'まだ、ひるごはんを食べていません。', id: 'Belum makan siang.' },
    ],
  },
  {
    number: 29,
    code: '29',
    groupId: 'A',
    groupLabel: 'Kelompok A',
    titleJp: 'まだ + KK Bentuk ています',
    formula: 'まだ + Kata Kerja Bentuk ています',
    meaning: 'Masih (sedang berlangsung)...',
    explanation:
      'Menyatakan bahwa suatu tindakan atau keadaan yang dimulai sebelumnya masih terus berlangsung sampai sekarang dan belum berhenti.',
    examples: [
      { jp: 'まだ、雨がふっています。', id: 'Hujan masih turun.' },
    ],
  },

  // ==================== KELOMPOK B ====================
  {
    number: 26,
    code: '26',
    groupId: 'B',
    groupLabel: 'Kelompok B',
    titleJp: 'KK Bentuk て + います ｜ KB + 中（ちゅう）',
    formula: 'KK Bentuk て + います （Khusus KK Kelompok 3: Kata Benda + 中［ちゅう］）',
    meaning: 'Sedang melakukan...',
    explanation:
      'Menyatakan kegiatan yang sedang berlangsung saat ini. Khusus kata kerja Kelompok 3 (する), kata bendanya dapat langsung diikuti 中（ちゅう） sehingga lebih ringkas (umum pada pesan singkat, papan informasi, atau percakapan kantor seperti 電話中, べんきょう中).',
    examples: [
      { jp: '今、本を読んでいます。', id: 'Sekarang sedang membaca buku.' },
      { jp: '今、電話中です。', id: 'Sekarang sedang menelepon / sedang dalam panggilan.' },
    ],
  },
  {
    number: 4,
    code: '04',
    groupId: 'B',
    groupLabel: 'Kelompok B',
    titleJp: 'KK Bentuk て + いました',
    formula: 'Kata Kerja Bentuk て + いました / （Kasual: 〜ていた）',
    meaning: 'Dulu sedang / rutin melakukan... (masa lampau)',
    explanation:
      'Bentuk lampau dari 〜ています. Dipakai untuk menyatakan (1) kegiatan yang sedang berlangsung pada titik waktu tertentu di masa lalu, atau (2) kebiasaan/rutinitas yang dilakukan berulang kali di masa lalu. Bentuk kasualnya: 〜ていた.',
    examples: [
      { jp: 'きのうのよる八時に、テレビを見ていました。', id: 'Kemarin malam jam 8 sedang menonton TV.' },
      { jp: '子どもの時、毎日ここであそんでいました。', id: 'Saat masih kecil, dulu setiap hari bermain di sini.' },
    ],
  },
  {
    number: 7,
    code: '07',
    groupId: 'B',
    groupLabel: 'Kelompok B',
    titleJp: '〜ている人',
    formula: 'Kata Kerja Bentuk て + いる + 人（ひと）',
    meaning: 'Orang yang sedang (memakai / melakukan)...',
    explanation:
      'Menggabungkan bentuk 〜ている langsung di depan kata benda 人 untuk menjelaskan ciri atau identitas seseorang di antara orang lain—baik berupa aksi yang sedang dikerjakan maupun kondisi/atribut yang sedang dipakai (seperti めがねをかけている, くつをはいている).',
    examples: [
      { jp: 'めがねをかけている人は、わたしの先生です。', id: 'Orang yang sedang memakai kacamata itu adalah guru saya.' },
      { jp: 'あそこで本を読んでいる人は、だれですか。', id: 'Orang yang sedang membaca buku di sana itu siapa?' },
    ],
  },
  {
    number: 47,
    code: '47',
    groupId: 'B',
    groupLabel: 'Kelompok B',
    titleJp: 'KB + が + KK Bentuk て + あります',
    formula: 'Kata Benda（Objek）+ が + Kata Kerja Transitif（他動詞）Bentuk て + あります',
    meaning: 'Sudah di-... (keadaan hasil persiapan sengaja)',
    explanation:
      'Menyatakan kondisi suatu benda yang sudah dipersiapkan dengan sengaja oleh seseorang dan hasilnya masih terlihat hingga sekarang. Kata kerja yang digunakan wajib kata kerja transitif (他動詞, seperti 書く, おく, あける), dan objeknya ditandai partikel が (bukan を).',
    examples: [
      { jp: 'ホワイトボードに、名前が書いてあります。', id: 'Di papan tulis putih sudah tertulis nama.' },
      { jp: 'つくえの上に、おかしがおいてあります。', id: 'Di atas meja sudah diletakkan camilan.' },
    ],
  },
  {
    number: 53,
    code: '53',
    groupId: 'B',
    groupLabel: 'Kelompok B',
    titleJp: 'KK Bentuk た / ない + まま',
    formula: 'KK Bentuk た ／ KK Bentuk ない + まま（atau ままで）、Kalimat 2',
    meaning: 'Tetap dalam keadaan... begitu saja',
    explanation:
      'Menyatakan bahwa kegiatan kedua dilakukan dengan membiarkan kondisi pertama tetap seperti semula tanpa diubah atau tanpa melakukan tindakan yang biasanya diharapkan. Bisa memakai bentuk た (tetap sudah dalam kondisi...) atau ない (tetap dalam kondisi belum/tanpa...).',
    examples: [
      { jp: 'めがねをかけたまま、ねました。', id: 'Tidur dalam keadaan tetap memakai kacamata.' },
      { jp: 'くつをぬがないまま、へやに入りました。', id: 'Masuk ke kamar dengan tetap tidak melepas sepatu.' },
    ],
  },

  // ==================== KELOMPOK C ====================
  {
    number: 5,
    code: '05',
    groupId: 'C',
    groupLabel: 'Kelompok C',
    titleJp: 'KK / KS い + から ｜ KB / KS な + だから',
    formula: 'KK（Bentuk Biasa / ます）・KS い + から ｜ KB・KS な（tanpa な）+ だから',
    meaning: 'Karena... (alasan sehari-hari)',
    explanation:
      'Menghubungkan sebab/alasan di kalimat pertama dengan akibat/tindakan di kalimat kedua. Sangat umum dalam percakapan sehari-hari dan cocok diikuti ajakan, perintah, atau pendapat pribadi. Bentuk sopan untuk KB/KS な adalah 〜ですから.',
    examples: [
      { jp: 'あした、テストがあるから、きょうはべんきょうします。', id: 'Karena besok ada tes, hari ini saya belajar.' },
      { jp: 'きょうは雨だから、いえにいます。', id: 'Karena hari ini hujan, saya di rumah.' },
      { jp: 'ここはしずかだから、べんきょうしやすいです。', id: 'Karena di sini tenang, jadi mudah untuk belajar.' },
    ],
  },
  {
    number: 10,
    code: '10',
    groupId: 'C',
    groupLabel: 'Kelompok C',
    titleJp: 'KK / KS い + ので ｜ KB / KS な + なので',
    formula: 'KK（Bentuk Biasa）・KS い + ので ｜ KB・KS な + なので',
    meaning: 'Karena... (lebih sopan & halus dari から)',
    explanation:
      'Sama-sama menyatakan sebab/alasan, tetapi bernuansa lebih objektif, halus, dan sopan. Pada KB dan KS な, wajib menggunakan なので (bukan だので). Paling tepat dipakai saat meminta izin, meminta maaf, atau berbicara kepada atasan/orang yang lebih dihormati.',
    examples: [
      { jp: 'あたまがいたいので、きょうは会社を休みます。', id: 'Karena kepala saya sakit, hari ini saya izin tidak masuk kerja.' },
      { jp: 'きょうは休みなので、いえでゆっくりします。', id: 'Karena hari ini libur, saya bersantai di rumah.' },
    ],
  },
  {
    number: 9,
    code: '09',
    groupId: 'C',
    groupLabel: 'Kelompok C',
    titleJp: 'KK / KS い + し ｜ KB / KS な + だし',
    formula: 'KK（Bentuk Biasa）・KS い + し ｜ KB・KS な（tanpa な）+ だし',
    meaning: 'Sudah..., ditambah lagi... (banyak alasan)',
    explanation:
      'Menyebutkan beberapa alasan secara berurutan yang mengarah ke satu kesimpulan. Terkadang hanya satu alasan yang diucapkan, namun tetap menyiratkan "selain itu masih ada alasan lain". Pada KB dan KS な wajib memakai だし.',
    examples: [
      { jp: 'この店は安いし、おいしいし、いつも行きます。', id: 'Toko ini sudah murah, enak pula, jadi saya selalu pergi ke sana.' },
      { jp: 'きょうは雨だし、さむいし、出かけたくないです。', id: 'Hari ini sudah hujan, dingin lagi, jadi saya tidak ingin keluar rumah.' },
    ],
  },
  {
    number: 22,
    code: '22',
    groupId: 'C',
    groupLabel: 'Kelompok C',
    titleJp: 'KK Potensial + し、KK Potensial + し',
    formula: 'KK Potensial（Bentuk Biasa）+ し、KK Potensial（Bentuk Biasa）+ し + Kesimpulan',
    meaning: 'Bisa..., dan juga bisa...',
    explanation:
      'Penerapan khusus pola 〜し dengan kata kerja bentuk kemampuan (可能形) untuk mendaftar beberapa keunggulan, kemudahan, atau hal yang dapat dilakukan di suatu tempat/benda.',
    examples: [
      {
        jp: 'このスマホはえいがも見られるし、おんがくも聞けるし、べんりです。',
        id: 'Ponsel pintar ini bisa untuk menonton film, juga bisa untuk mendengarkan musik, jadi praktis.',
      },
    ],
  },
  {
    number: 21,
    code: '21',
    groupId: 'C',
    groupLabel: 'Kelompok C',
    titleJp: 'KK Potensial Bentuk て / なくて、Kalimat 2',
    formula: 'KK Potensial Positif（〜えて・〜られて・できて） ｜ Negatif（〜えなくて・〜られなくて・できなくて）',
    meaning: 'Karena bisa / tidak bisa..., maka...',
    explanation:
      'Menyambung kata kerja bentuk kemampuan (positif 〜て atau negatif 〜なくて) dengan perasaan atau akibat alami yang muncul karenanya (seperti うれしい, こまりました, よかった).',
    examples: [
      { jp: '日本語が話せて、しごとがたのしいです。', id: 'Karena bisa berbahasa Jepang, pekerjaan jadi menyenangkan.' },
      { jp: 'えいごが話せなくて、こまりました。', id: 'Karena tidak bisa berbahasa Inggris, saya jadi kerepotan.' },
    ],
  },

  // ==================== KELOMPOK D ====================
  {
    number: 3,
    code: '03',
    groupId: 'D',
    groupLabel: 'Kelompok D',
    titleJp: 'Kalimat 1（Bentuk て）、Kalimat 2',
    formula: 'KK Bentuk て ／ KS い → くて ／ KS な・KB + で、Kalimat 2',
    meaning: '...dan... (menggabungkan kalimat)',
    explanation:
      'Bentuk sambung dasar untuk merangkai dua tindakan yang berurutan (KK bentuk て) atau dua deskripsi/sifat yang sejalan (KS い → くて, KS な / KB + で).',
    examples: [
      { jp: 'ごはんを食べて、はをみがきます。', id: 'Makan nasi, lalu menggosok gigi.' },
      { jp: 'このかばんは安くて、かるいです。', id: 'Tas ini murah dan ringan.' },
      { jp: 'たなかさんは、しずかで、やさしい人です。', id: 'Tanaka adalah orang yang tenang dan baik hati.' },
    ],
  },
  {
    number: 15,
    code: '15',
    groupId: 'D',
    groupLabel: 'Kelompok D',
    titleJp: 'KK Bentuk て + から、Kegiatan 2',
    formula: 'Kata Kerja Bentuk て + から、Kalimat 2',
    meaning: 'Setelah selesai..., lalu...',
    explanation:
      'Menegaskan bahwa Kegiatan 1 harus benar-benar tuntas terlebih dahulu sebelum Kegiatan 2 dilakukan. Menekankan urutan kronologis yang ketat.',
    examples: [
      { jp: 'てをあらってから、ごはんを食べます。', id: 'Setelah mencuci tangan, barulah makan nasi.' },
    ],
  },
  {
    number: 35,
    code: '35',
    groupId: 'D',
    groupLabel: 'Kelompok D',
    titleJp: 'KK Bentuk ます + ながら',
    formula: 'Kata Kerja Bentuk ます（hapus ます）+ ながら、Kegiatan Utama',
    meaning: 'Sambil...',
    explanation:
      'Menyatakan dua kegiatan yang dilakukan bersamaan pada saat yang sama oleh subjek yang sama. Kegiatan utama/fokus utamanya berada di kata kerja paling akhir (setelah koma).',
    examples: [
      { jp: 'おんがくを聞きながら、本を読みます。', id: 'Membaca buku sambil mendengarkan musik.' },
    ],
  },
  {
    number: 12,
    code: '12',
    groupId: 'D',
    groupLabel: 'Kelompok D',
    titleJp: 'KK て、Kegiatan 2 ｜ KK ないで、Kegiatan 2',
    formula: 'KK Bentuk て + Kegiatan 2（dengan...） ｜ KK Bentuk ない + で + Kegiatan 2（tanpa...）',
    meaning: 'Melakukan Kegiatan 2 dengan / tanpa Kegiatan 1',
    explanation:
      'Menjelaskan cara, metode, atau kondisi penyerta saat melakukan Kegiatan 2. KK て berarti melakukannya "dengan/disertai A", sedangkan KK ないで berarti melakukannya "tanpa melakukan A" (padahal biasanya A dilakukan).',
    examples: [
      { jp: 'さとうを入れて、コーヒーを飲みます。', id: 'Minum kopi dengan memasukkan gula.' },
      { jp: 'さとうを入れないで、コーヒーを飲みます。', id: 'Minum kopi tanpa memasukkan gula.' },
    ],
  },
  {
    number: 33,
    code: '33',
    groupId: 'D',
    groupLabel: 'Kelompok D',
    titleJp: 'KK Bentuk た + りして',
    formula: 'Kata Kerja Bentuk た + りして、Kalimat Kesimpulan',
    meaning: 'Melakukan kegiatan seperti..., dan lain-lain',
    explanation:
      'Menyebutkan satu atau beberapa tindakan sebagai contoh saja dari keseluruhan aktivitas yang dilakukan, lalu disimpulkan di akhir kalimat. Tidak bermaksud merinci semua kegiatan secara berurutan.',
    examples: [
      {
        jp: '休みは、本を読んだり、えいがを見たりして、ゆっくりします。',
        id: 'Saat libur, saya bersantai dengan melakukan hal-hal seperti membaca buku, menonton film, dan lain-lain.',
      },
    ],
  },

  // ==================== KELOMPOK E ====================
  {
    number: 6,
    code: '06',
    groupId: 'E',
    groupLabel: 'Kelompok E',
    titleJp: 'KK / KS い + けど ｜ KB / KS な + だけど',
    formula: 'KK（Bentuk Biasa / ます）・KS い + けど ｜ KB・KS な（tanpa な）+ だけど / （Sopan: 〜ですけど）',
    meaning: 'Tetapi / namun... (percakapan kasual)',
    explanation:
      'Menghubungkan dua pernyataan yang berlawanan atau tidak sesuai ekspektasi dalam percakapan akrab. Versi sopannya 〜ですけど. Selain "tetapi", juga kerap dipakai sebagai penghalus/kalimat pembuka sebelum bertanya atau meminta bantuan.',
    examples: [
      { jp: 'この店は高いけど、おいしいです。', id: 'Toko ini mahal, tetapi enak.' },
      { jp: 'きょうはひまだけど、お金がありません。', id: 'Hari ini senggang, tetapi tidak punya uang.' },
    ],
  },
  {
    number: 58,
    code: '58',
    groupId: 'E',
    groupLabel: 'Kelompok E',
    titleJp: 'KK Bentuk て + も',
    formula: 'KK Bentuk て ／ KS い → くて ／ KS な・KB + で + も',
    meaning: 'Meskipun / walaupun / bahkan jika...',
    explanation:
      'Menyatakan kondisi konsesif: sekalipun hal di kalimat 1 terjadi, hasil atau keputusan di kalimat 2 tetap sama dan tidak terpengaruh. Untuk KS い menjadi 〜くても, dan KS な / KB menjadi 〜でも.',
    examples: [
      { jp: '雨がふっても、学校へ行きます。', id: 'Meskipun hujan turun, saya tetap pergi ke sekolah.' },
      { jp: '安くても、買いません。', id: 'Walaupun murah, saya tidak akan beli.' },
      { jp: '雨でも、出かけます。', id: 'Walaupun hujan, saya tetap pergi keluar.' },
    ],
  },
  {
    number: 49,
    code: '49',
    groupId: 'E',
    groupLabel: 'Kelompok E',
    titleJp: 'Kata Tanya + KK Bentuk て + も',
    formula: 'Kata Tanya（誰・どこ・何・いつ）+ KK Bentuk て + も / （Negatif: 〜なくても）',
    meaning: '...pun (dalam kondisi apa saja tetap sama)',
    explanation:
      'Pola 〜ても yang diawali kata tanya (だれ, どこ, 何, いつ, いくら) untuk menyatakan cakupan tanpa pengecualian: apa pun, siapa pun, di mana pun, atau berapa pun kondisinya, hasilnya tetap sama.',
    examples: [
      { jp: 'どこへ行っても、人が多いですね。', id: 'Pergi ke mana pun, orangnya ramai ya.' },
      { jp: 'いくら高くても、これを買いたいです。', id: 'Betapa pun mahalnya, saya ingin membeli ini.' },
    ],
  },

  // ==================== KELOMPOK F ====================
  {
    number: 8,
    code: '08',
    groupId: 'F',
    groupLabel: 'Kelompok F',
    titleJp: 'KK / KS い + よ ｜ KB / KS な + だよ',
    formula: 'KK（Bentuk Biasa / ます）・KS い + よ ｜ KB・KS な（tanpa な）+ だよ',
    meaning: '...lho (menegaskan informasi baru)',
    explanation:
      'Partikel akhir kalimat untuk menyampaikan informasi baru, mengingatkan, atau menegaskan sesuatu yang kemungkinan belum diketahui lawan bicara. Pada KB dan KS な bentuk akrab wajib memakai だよ (bukan よ langsung).',
    examples: [
      { jp: 'このケーキ、おいしいですよ。', id: 'Kue ini enak lho.' },
      { jp: 'あしたは休みだよ。', id: 'Besok libur lho.' },
    ],
  },
  {
    number: 30,
    code: '30',
    groupId: 'F',
    groupLabel: 'Kelompok F',
    titleJp: 'KK / KS い + んです ｜ KB / KS な + なんです',
    formula: 'KK（Bentuk Biasa）・KS い + んです ｜ KB・KS な + なんです',
    meaning: 'Penekanan / meminta atau memberi penjelasan',
    explanation:
      'Digunakan untuk (1) memberi alasan/latar belakang atas situasi yang tampak di hadapan lawan bicara, atau (2) meminta penjelasan/klarifikasi (〜んですか). Pada KB dan KS な wajib memakai なんです (bentuk lampau: だったんです).',
    examples: [
      { jp: 'おなかがいたいんです。', id: 'Sebenarnya/karena perut saya sakit.' },
      { jp: 'きょう、休むんですか。——はい、かぜなんです。', id: 'Hari ini mau izin libur ya? — Iya, soalnya sedang flu.' },
    ],
  },
  {
    number: 41,
    code: '41',
    groupId: 'F',
    groupLabel: 'Kelompok F',
    titleJp: '〜の？（di akhir kalimat tanya kasual）',
    formula: 'KK（Bentuk Biasa）・KS い + の？ ｜ KB・KS な + なの？',
    meaning: '...ya? / kenapa...? (meminta penjelasan)',
    explanation:
      'Bentuk percakapan kasual dari 〜んですか？. Dipakai kepada teman, keluarga, atau orang yang lebih muda saat ingin memastikan sesuatu atau bertanya dengan rasa ingin tahu berdasarkan situasi yang terlihat. Pada KB dan KS な wajib なの？.',
    examples: [
      { jp: 'あした、パーティーに行かないの？', id: 'Besok kamu tidak pergi ke pesta, ya?' },
      { jp: 'きょう、休みなの？', id: 'Hari ini libur, ya?' },
    ],
  },

  // ==================== KELOMPOK G ====================
  {
    number: 13,
    code: '13',
    groupId: 'G',
    groupLabel: 'Kelompok G',
    titleJp: 'KB + なら',
    formula: 'Kata Benda + なら、Kalimat Saran / Pendapat / Informasi',
    meaning: 'Kalau (mengenai topik itu)...',
    explanation:
      'Mengangkat topik yang baru saja disebut atau dibicarakan lawan bicara, lalu memberikan saran, opini, rekomendasi, atau informasi terkait topik tersebut. Kata benda langsung ditempelkan ke なら tanpa だ.',
    examples: [
      { jp: '日本の食べものなら、すしがいちばんおいしいです。', id: 'Kalau soal makanan Jepang, sushi yang paling enak.' },
      { jp: '安いカメラなら、あの店がいいですよ。', id: 'Kalau mencari kamera murah, toko itu bagus lho.' },
    ],
  },
  {
    number: 24,
    code: '24',
    groupId: 'G',
    groupLabel: 'Kelompok G',
    titleJp: 'KK Bentuk た + ら（〜たら）',
    formula: 'KK Bentuk た + ら ／ KS い → かったら ／ KS な・KB + だったら',
    meaning: 'Kalau / seandainya / setelah...',
    explanation:
      'Pola syarat paling fleksibel dalam Bahasa Jepang. Bisa berarti (1) pengandaian/syarat ("kalau hujan...", "seandainya punya uang..."), maupun (2) urutan waktu setelah sesuatu pasti terjadi ("begitu sampai di stasiun..."). KS い → かったら, KS な/KB → だったら.',
    examples: [
      { jp: 'あした、雨がふったら、いえにいます。', id: 'Kalau besok hujan turun, saya di rumah.' },
      { jp: 'お金があったら、車を買いたいです。', id: 'Kalau punya uang, saya ingin membeli mobil.' },
      { jp: '駅についたら、電話してください。', id: 'Kalau/setelah sampai di stasiun, tolong telepon ya.' },
    ],
  },
  {
    number: 23,
    code: '23',
    groupId: 'G',
    groupLabel: 'Kelompok G',
    titleJp: 'KK / KS / KB + 時（とき）',
    formula: 'KK（Kamus・ない・た・ている） ／ KS い ／ KS な + な ／ KB + の + 時',
    meaning: 'Ketika / pada waktu / saat...',
    explanation:
      'Menunjukkan waktu atau masa terjadinya kegiatan utama. Perhatikan perubahan bentuk sebelum 時: KK Kamus + 時 berarti sebelum/saat akan melakukan (日本へ行く時 = saat akan berangkat/di jalan menuju Jepang), sedangkan KK た + 時 berarti setelah tiba/selesai melakukan (日本へ行った時 = saat sudah berada di Jepang).',
    examples: [
      { jp: '日本へ行く時、カメラを買います。', id: 'Saat akan pergi ke Jepang, saya akan membeli kamera.' },
      { jp: 'ひまな時、えいがを見ます。', id: 'Saat senggang, saya menonton film.' },
      { jp: '子どもの時、よくこの川でおよぎました。', id: 'Saat masih kecil, saya sering berenang di sungai ini.' },
    ],
  },

  // ==================== KELOMPOK H ====================
  {
    number: 18,
    code: '18',
    groupId: 'H',
    groupLabel: 'Kelompok H',
    titleJp: 'KK Bentuk た + らいいですか',
    formula: 'Kata Tanya（何・どこ・いつ・どんな〜）+ KK Bentuk た + らいいですか',
    meaning: 'Sebaiknya... ya? (meminta saran)',
    explanation:
      'Dipakai bersama kata tanya (何, どこ, いつ, どう) untuk meminta saran, nasihat, atau rekomendasi kepada lawan bicara mengenai tindakan yang paling baik diambil.',
    examples: [
      { jp: 'どこでこれを買ったらいいですか。', id: 'Sebaiknya saya membeli ini di mana ya?' },
      { jp: 'かぜの時は、どうしたらいいですか。', id: 'Saat flu, sebaiknya saya bagaimana ya?' },
    ],
  },
  {
    number: 37,
    code: '37',
    groupId: 'H',
    groupLabel: 'Kelompok H',
    titleJp: 'Bentuk Syarat（条件形 / 〜ば）+ いいですか',
    formula: 'Kata Tanya + KK Bentuk ば（Kelompok 1: u→eba ／ Kelompok 2: ru→reba ／ Kelompok 3: すれば・来れば）+ いいですか',
    meaning: 'Sebaiknya bagaimana... ya? (menanyakan aturan)',
    explanation:
      'Bentuk syarat 〜ば yang dirangkai dengan いいですか untuk menanyakan cara, prosedur, aturan, atau solusi praktis agar suatu masalah/urusan beres.',
    examples: [
      { jp: 'このもんだいは、どうすればいいですか。', id: 'Soal ini sebaiknya dikerjakan bagaimana / harus diapakan ya?' },
    ],
  },
  {
    number: 19,
    code: '19',
    groupId: 'H',
    groupLabel: 'Kelompok H',
    titleJp: 'KK Bentuk た + ほうがいいです',
    formula: 'Positif: KK Bentuk た + ほうがいいです ｜ Negatif: KK Bentuk ない + ほうがいいです',
    meaning: 'Sebaiknya... (memberikan saran)',
    explanation:
      'Digunakan ketika memberikan saran, anjuran, atau peringatan ringan kepada seseorang. Positif memakai bentuk lampau (KK た + ほうがいいです), sedangkan negatif memakai KK ない + ほうがいいです (sebaiknya tidak...).',
    examples: [
      { jp: 'かぜの時は、くすりを飲んだほうがいいです。', id: 'Saat flu, sebaiknya minum obat.' },
      { jp: 'よるおそくに、コーヒーを飲まないほうがいいです。', id: 'Malam-malam sebaiknya tidak minum kopi.' },
    ],
  },

  // ==================== KELOMPOK I ====================
  {
    number: 14,
    code: '14',
    groupId: 'I',
    groupLabel: 'Kelompok I',
    titleJp: '〜ちゃだめです ｜ 〜じゃだめです',
    formula: 'KK Bentuk て（ganti て → ちゃ ／ で → じゃ）+ だめです（だめ）',
    meaning: 'Jangan... / tidak boleh... (kasual)',
    explanation:
      'Bentuk lisan akrab dari 〜てはいけません. Akhiran 〜ては melebur menjadi 〜ちゃ, dan 〜では melebur menjadi 〜じゃ. Dipakai kepada teman, anak-anak, atau orang dekat.',
    examples: [
      { jp: 'ここでしゃしんをとっちゃだめです。', id: 'Tidak boleh mengambil foto di sini.' },
      { jp: 'あそこでおよいじゃだめです。', id: 'Jangan/tidak boleh berenang di sana.' },
    ],
  },
  {
    number: 55,
    code: '55',
    groupId: 'I',
    groupLabel: 'Kelompok I',
    titleJp: 'Bentuk Perintah（命令形） & Larangan Keras（〜な）',
    formula: 'Perintah: Kelompok 1 u→e（座れ・泳げ） ｜ Kelompok 2 ru→ro（食べろ） ｜ Kelompok 3 する→しろ・来る→来い / Larangan: KK Kamus + な',
    meaning: 'Perintah tegas (!) & Jangan... (larangan keras)',
    explanation:
      'Bentuk instruksi dan larangan paling kuat dan langsung dalam Bahasa Jepang. Biasanya hanya dipakai pada keadaan darurat/bahaya, rambu/tanda peringatan, sorakan olahraga, fiksi/anime, atau oleh pembicara yang berotoritas penuh dalam situasi akrab/kasar.',
    examples: [
      { jp: 'はやく行け！', id: 'Cepat pergi!' },
      { jp: 'はやく食べろ！', id: 'Cepat makan!' },
      { jp: 'ここに来い！', id: 'Ke sini!' },
      { jp: 'ここでしゃしんをとるな！', id: 'Jangan ambil foto di sini!' },
    ],
  },
  {
    number: 56,
    code: '56',
    groupId: 'I',
    groupLabel: 'Kelompok I',
    titleJp: 'KK Bentuk Kamus / ない + ようにしてください',
    formula: 'KK Bentuk Kamus（atau KK Bentuk ない）+ ようにしてください',
    meaning: 'Tolong usahakan untuk / agar tidak...',
    explanation:
      'Permintaan atau imbauan yang sopan dan lembut agar lawan bicara membiasakan diri, berhati-hati, atau berusaha menjaga suatu kondisi (misalnya aturan kesehatan atau ketepatan waktu).',
    examples: [
      { jp: '毎日、くすりを飲むようにしてください。', id: 'Tolong usahakan minum obat setiap hari.' },
      { jp: '時間におくれないようにしてください。', id: 'Tolong usahakan agar tidak terlambat.' },
    ],
  },

  // ==================== KELOMPOK J ====================
  {
    number: 34,
    code: '34',
    groupId: 'J',
    groupLabel: 'Kelompok J',
    titleJp: '〜なくちゃならない',
    formula: 'Kata Kerja Bentuk ない（hapus い）+ くちゃならない',
    meaning: 'Harus... (bentuk kasual dari 〜なければなりません)',
    explanation:
      'Peleburan kasual dari 〜なくてはならない (KK ない hapus い + くちゃならない). Menyatakan kewajiban yang perlu dilakukan dalam percakapan santai atau monolog.',
    examples: [
      { jp: 'あしたはテストだから、きょうはべんきょうしなくちゃならない。', id: 'Karena besok ada tes, hari ini saya harus belajar.' },
    ],
  },
  {
    number: 38,
    code: '38',
    groupId: 'J',
    groupLabel: 'Kelompok J',
    titleJp: '〜なくちゃ',
    formula: 'Kata Kerja Bentuk ない（hapus い）+ くちゃ',
    meaning: 'Harus... (singkatan kasual)',
    explanation:
      'Bentuk yang lebih pendek lagi dari 〜なくちゃならない dengan membuang ならない di belakangnya. Terdengar sangat akrab, praktis, dan sering dipakai saat terburu-buru atau berbicara kepada diri sendiri.',
    examples: [
      { jp: 'もう八時だ。はやく行かなくちゃ。', id: 'Sudah jam 8 nih. Harus cepat pergi.' },
    ],
  },
  {
    number: 39,
    code: '39',
    groupId: 'J',
    groupLabel: 'Kelompok J',
    titleJp: '〜なきゃ',
    formula: 'Kata Kerja Bentuk ない（hapus い）+ きゃ',
    meaning: 'Harus... (singkatan kasual paling umum)',
    explanation:
      'Peleburan kasual dari 〜なければならない / 〜なきゃいけない (KK ない hapus い + きゃ). Ini adalah singkatan "harus" yang paling sering terdengar dalam percakapan Jepang sehari-hari.',
    examples: [
      { jp: 'あした六時におきなきゃ。', id: 'Besok harus bangun jam 6.' },
    ],
  },

  // ==================== KELOMPOK K ====================
  {
    number: 16,
    code: '16',
    groupId: 'K',
    groupLabel: 'Kelompok K',
    titleJp: 'Bentuk Kemampuan / Potensial（可能形）',
    formula: 'Kelompok 1: u → eru（飲む→飲める） ｜ Kelompok 2: ru → rareru（食べる→食べられる） ｜ Kelompok 3: する→できる・来る→来られる',
    meaning: 'Bisa / dapat melakukan...',
    explanation:
      'Menyatakan kemampuan seseorang atau kemungkinan suatu kegiatan dapat dilakukan. Catatan partikel penting: objek dari kata kerja potensial biasanya ditandai partikel が (bukan を), seperti すしが食べられる.',
    examples: [
      { jp: 'わたしはかんじが読めます。', id: 'Saya bisa membaca kanji.' },
      { jp: 'わたしはすしが食べられます。', id: 'Saya bisa makan sushi.' },
      { jp: 'あした、パーティーに来られますか。', id: 'Apakah besok bisa datang ke pesta?' },
    ],
  },
  {
    number: 60,
    code: '60',
    groupId: 'K',
    groupLabel: 'Kelompok K',
    titleJp: 'KK Potensial + ようになりました',
    formula: 'Kata Kerja Bentuk Kemampuan（Bentuk Kamus）+ ようになりました',
    meaning: 'Sudah menjadi bisa... (hasil proses)',
    explanation:
      'Menyatakan perubahan keadaan dari sebelumnya tidak bisa menjadi bisa, biasanya berkat latihan, kebiasaan, atau berjalannya waktu.',
    examples: [
      { jp: '毎日れんしゅうしたので、日本語が話せるようになりました。', id: 'Karena berlatih setiap hari, sekarang sudah jadi bisa berbahasa Jepang.' },
      { jp: 'にがいコーヒーが飲めるようになりました。', id: 'Sudah jadi bisa minum kopi pahit.' },
    ],
  },
  {
    number: 57,
    code: '57',
    groupId: 'K',
    groupLabel: 'Kelompok K',
    titleJp: 'KK Potensial / 〜たい + なくなります',
    formula: 'KK Bentuk ない（ganti い di akhir → くなります）',
    meaning: 'Menjadi tidak bisa / menjadi tidak ingin...',
    explanation:
      'Menyatakan perubahan sebaliknya — dari sebelumnya bisa/ingin menjadi tidak bisa atau tidak ingin lagi akibat suatu sebab atau kondisi tertentu (kata kerja negatif 〜ない → い diganti くなります).',
    examples: [
      { jp: 'あしがいたくて、はしれなくなりました。', id: 'Karena kaki sakit, saya jadi tidak bisa berlari.' },
      { jp: 'あまいものをたくさん食べたので、食べたくなくなりました。', id: 'Karena sudah makan banyak makanan manis, jadi tidak ingin makan lagi.' },
    ],
  },
  {
    number: 25,
    code: '25',
    groupId: 'K',
    groupLabel: 'Kelompok K',
    titleJp: 'Bentuk Pasif / 受け身（うけみ）',
    formula: 'Kelompok 1: ない→れる（書く→書かれる；akhiran う→わ+れます） ｜ Kelompok 2: ない→られる（食べる→食べられる） ｜ Kelompok 3: する→される・来る→来られる',
    meaning: 'Di-... (kalimat pasif)',
    explanation:
      'Menyatakan subjek dikenai suatu tindakan oleh pihak lain (ditandai partikel に). Dalam Bahasa Jepang, pasif juga sering dipakai untuk mengungkapkan kerugian/gangguan (meiwaku no ukemi), misalnya kue kita dimakan orang lain tanpa izin.',
    examples: [
      { jp: 'わたしは先生にほめられました。', id: 'Saya dipuji oleh guru.' },
      { jp: 'きのう、おとうとにケーキを食べられました。', id: 'Kemarin kue saya dimakan oleh adik laki-laki.' },
      { jp: 'この本は、たくさんの人に読まれています。', id: 'Buku ini dibaca oleh banyak orang.' },
    ],
  },

  // ==================== KELOMPOK L ====================
  {
    number: 20,
    code: '20',
    groupId: 'L',
    groupLabel: 'Kelompok L',
    titleJp: 'KK Bentuk Kamus + つもりです',
    formula: 'KK Bentuk Kamus（atau KK Bentuk ない）+ つもりです',
    meaning: 'Berencana / berniat untuk...',
    explanation:
      'Menyatakan rencana atau niat yang sudah cukup mantap dan jelas di dalam pikiran pembicara. Bisa juga dipakai dalam bentuk negatif (KK ない + つもりです = berniat untuk tidak...).',
    examples: [
      { jp: '来年、日本へ行くつもりです。', id: 'Tahun depan saya berencana pergi ke Jepang.' },
      { jp: 'あしたは、どこにも出かけないつもりです。', id: 'Besok saya berniat tidak pergi ke mana-mana.' },
    ],
  },
  {
    number: 61,
    code: '61',
    groupId: 'L',
    groupLabel: 'Kelompok L',
    titleJp: 'KK Bentuk Ajakan（意向形）+ と思います / と思っています',
    formula: 'Kelompok 1: u→ou（話す→話そう） ｜ Kelompok 2: ru→you（食べる→食べよう） ｜ Kelompok 3: する→しよう・来る→来よう + と思います / と思っています',
    meaning: 'Saya berniat / berencana untuk...',
    explanation:
      'Menggunakan bentuk ajakan/kehendak (volitional) ditambah とおもいます (keputusan yang baru muncul/diucapkan saat itu) atau とおもっています (niat yang sudah dipikirkan sejak beberapa waktu lalu).',
    examples: [
      { jp: '来週、本を買おうとおもいます。', id: 'Minggu depan saya berencana/kepengin membeli buku.' },
      { jp: '来年、日本へ行こうとおもっています。', id: 'Sejak beberapa waktu lalu saya berniat pergi ke Jepang tahun depan.' },
    ],
  },

  // ==================== KELOMPOK M ====================
  {
    number: 31,
    code: '31',
    groupId: 'M',
    groupLabel: 'Kelompok M',
    titleJp: 'KB + しか + KK Bentuk Negatif（〜ません / 〜ない）',
    formula: 'Kata Benda / Jumlah + しか + Kata Kerja Bentuk Negatif（〜ません / 〜ない）',
    meaning: 'Hanya... (bernuansa sedikit / kurang)',
    explanation:
      'Membatasi jumlah atau pilihan dengan perasaan sedikit, kurang, atau terbatas. Pola ini wajib ditutup dengan kata kerja bentuk negatif. Partikel が dan を dihilangkan ketika digabung dengan しか.',
    examples: [
      { jp: 'お金が百円しかありません。', id: 'Uang saya hanya ada 100 yen [terasa sedikit/kurang].' },
      { jp: 'わたしはひらがなしか書けません。', id: 'Saya hanya bisa menulis hiragana [belum bisa yang lain].' },
    ],
  },
  {
    number: 32,
    code: '32',
    groupId: 'M',
    groupLabel: 'Kelompok M',
    titleJp: 'KB / KK + だけ',
    formula: 'Kata Benda / Kata Kerja + だけ（bisa diikuti kalimat positif maupun negatif）',
    meaning: 'Hanya / cuma / saja... (netral)',
    explanation:
      'Membatasi sesuatu secara netral/objektif tanpa menilai itu sedikit atau kurang. Umumnya diikuti kalimat positif, tetapi bisa juga diikuti negatif dengan makna berbeda (百円だけありません = hanya 100 yen itu yang tidak ada).',
    examples: [
      { jp: 'お金が百円だけあります。', id: 'Uang saya ada 100 yen saja [netral].' },
      { jp: '見るだけです。', id: 'Hanya melihat saja.' },
    ],
  },
  {
    number: 48,
    code: '48',
    groupId: 'M',
    groupLabel: 'Kelompok M',
    titleJp: 'KB 1 + だけじゃなくて、KB 2 + も',
    formula: 'KB 1 + だけじゃなくて、KB 2 + も / （Bentuk sopan: 〜だけではなくて、〜も）',
    meaning: 'Tidak hanya..., tetapi juga...',
    explanation:
      'Menyatakan bahwa suatu hal tidak terbatas pada KB 1 saja, melainkan mencakup KB 2 juga. Bentuk lebih sopan/tertulisnya: 〜だけではなくて、〜も.',
    examples: [
      { jp: 'わたしはすしだけじゃなくて、ラーメンもすきです。', id: 'Saya tidak hanya suka sushi, tetapi juga suka ramen.' },
    ],
  },

  // ==================== KELOMPOK N ====================
  {
    number: 40,
    code: '40',
    groupId: 'N',
    groupLabel: 'Kelompok N',
    titleJp: 'KK Kamus / KK ない + ように、Kalimat 2',
    formula: 'KK Kemampuan・わかる・できる・なる ／ KK Bentuk ない + ように、Usaha',
    meaning: 'Supaya / agar...',
    explanation:
      'Menyatakan tujuan berupa keadaan atau hasil yang tidak sepenuhnya dikendalikan oleh kehendak langsung, sehingga di depan ように digunakan kata kerja non-kehendak (bentuk potensial, わかる, できる, なる) atau bentuk negatif (KK ない, mis. supaya tidak lupa). Subjek kedua klausa bisa sama maupun berbeda.',
    examples: [
      { jp: 'わすれないように、メモします。', id: 'Mencatat supaya tidak lupa.' },
      { jp: '日本語が話せるように、毎日れんしゅうします。', id: 'Berlatih setiap hari supaya bisa berbahasa Jepang.' },
    ],
  },
  {
    number: 51,
    code: '51',
    groupId: 'N',
    groupLabel: 'Kelompok N',
    titleJp: 'KB + のために',
    formula: 'Kata Benda + の + ために、Kalimat',
    meaning: 'Bagi / untuk (kepentingan)...',
    explanation:
      'Menunjukkan pihak atau hal yang menjadi tujuan/manfaat dari suatu tindakan atau usaha (di depan ために berupa kata benda + partikel の).',
    examples: [
      { jp: 'かぞくのために、はたらきます。', id: 'Bekerja untuk keluarga.' },
      { jp: '子どものために、本を買いました。', id: 'Membeli buku untuk anak.' },
    ],
  },
  {
    number: 52,
    code: '52',
    groupId: 'N',
    groupLabel: 'Kelompok N',
    titleJp: 'KK Bentuk Kamus + ために',
    formula: 'Kata Kerja Bentuk Kamus（Aksi Kehendak）+ ために、Kalimat Usaha',
    meaning: 'Demi / untuk (tujuan yang dikendalikan sendiri)',
    explanation:
      'Menyatakan tujuan jelas yang dapat dikendalikan langsung oleh kemauan subjek (kata kerja kehendak/意志動詞). Syarat penting: subjek kalimat pertama dan kalimat kedua wajib sama.',
    examples: [
      { jp: '日本へ行くために、お金をためます。', id: 'Menabung uang demi pergi ke Jepang.' },
      { jp: '車を買うために、毎日アルバイトをします。', id: 'Bekerja paruh waktu setiap hari demi membeli mobil.' },
    ],
  },
  {
    number: 54,
    code: '54',
    groupId: 'N',
    groupLabel: 'Kelompok N',
    titleJp: 'KK Bentuk Kamus + のに',
    formula: 'Kata Kerja Bentuk Kamus + のに + 使います / 役に立ちます / いいです',
    meaning: 'Untuk / berguna untuk / cocok untuk...',
    explanation:
      'Menjelaskan fungsi, kegunaan, atau kecocokan suatu benda, alat, waktu, atau tempat. Biasanya diikuti kata-kata penilaian/penggunaan seperti つかいます, やくにたちます, いいです, べんりです.',
    examples: [
      { jp: 'このはさみは、かみをきるのにつかいます。', id: 'Gunting ini digunakan untuk memotong kertas.' },
      { jp: 'このかばんは、りょこうに行くのにいいです。', id: 'Tas ini cocok/bagus untuk dipakai pergi berwisata.' },
    ],
  },

  // ==================== KELOMPOK O ====================
  {
    number: 62,
    code: '62',
    groupId: 'O',
    groupLabel: 'Kelompok O',
    titleJp: 'KK Bentuk て + あげます',
    formula: '（私は）+ Penerima Bantuan + に + KK Bentuk て + あげます',
    meaning: 'Melakukan... untuk orang lain (memberi bantuan)',
    explanation:
      'Menyatakan bahwa saya/pihak kita melakukan suatu tindakan kebaikan untuk orang lain. Catatan kesopanan: hindari memakai 〜てあげます langsung kepada atasan atau orang yang lebih tinggi karena dapat terkesan menggurui/merasa berjasa.',
    examples: [
      { jp: 'わたしは友だちに、かんじをおしえてあげました。', id: 'Saya mengajari kanji untuk teman saya.' },
    ],
  },
  {
    number: 63,
    code: '63',
    groupId: 'O',
    groupLabel: 'Kelompok O',
    titleJp: 'KK Bentuk て + もらいます',
    formula: '（私は）+ Pemberi Bantuan + に + KK Bentuk て + もらいます',
    meaning: 'Menerima bantuan / di-...-kan oleh...',
    explanation:
      'Dilihat dari sudut pandang penerima bantuan (わたしは). Pemberi bantuan ditandai partikel に (atau から). Bernuansa netral—sering dipakai ketika penerima meminta tolong atau menerima layanan secara wajar.',
    examples: [
      { jp: 'わたしは先生に、かんじをおしえてもらいました。', id: 'Saya diajari kanji oleh guru / menerima bantuan dari guru.' },
    ],
  },
  {
    number: 64,
    code: '64',
    groupId: 'O',
    groupLabel: 'Kelompok O',
    titleJp: 'KK Bentuk て + くれました',
    formula: 'Pemberi Bantuan + は +（私に）+ KK Bentuk て + くれます / くれました',
    meaning: 'Orang lain berbaik hati melakukan... untuk saya/kami',
    explanation:
      'Dilihat dari sudut pandang pemberi bantuan sebagai subjek (先生は), dengan penerima adalah saya atau keluarga/kelompok saya (わたしに, sering dihilangkan karena sudah jelas). Menekankan rasa terima kasih atas kebaikan si pemberi.',
    examples: [
      { jp: '先生はわたしに、かんじをおしえてくれました。', id: 'Guru berbaik hati mengajari saya kanji.' },
    ],
  },

  // ==================== POLA BERDIRI SENDIRI ====================
  {
    number: 2,
    code: '02',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: '〜という意味（いみ）です',
    formula: 'Kata / Kanji / Kalimat + という意味（いみ）です',
    meaning: 'Artinya / berarti...',
    explanation:
      'Dipakai untuk mendefinisikan arti suatu kata, istilah, kanji, rambu, atau kalimat lain.',
    examples: [
      { jp: '「きんえん」は、たばこをすってはいけないといういみです。', id: '"Kin\'en" artinya tidak boleh merokok.' },
    ],
  },
  {
    number: 11,
    code: '11',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: 'KK Kamus / KS い + のは ｜ KS な + なのは',
    formula: 'KK（Bentuk Biasa）・KS い + のは ｜ KS な + なのは + KB + です',
    meaning: 'Yang... adalah...',
    explanation:
      'Partikel の mengubah kata kerja atau kata sifat menjadi kata benda (nominalisasi) sebagai topik kalimat, baik untuk memberi komentar (〜するのは楽しいです) maupun menyorot satu hal spesifik (〜のは KB です).',
    examples: [
      { jp: '日本語をべんきょうするのは、たのしいです。', id: 'Belajar bahasa Jepang itu menyenangkan.' },
      { jp: 'あまいのは、このケーキです。', id: 'Yang manis adalah kue ini.' },
      { jp: '駅からちかくてべんりなのは、このホテルです。', id: 'Yang dekat dari stasiun dan praktis adalah hotel ini.' },
    ],
  },
  {
    number: 17,
    code: '17',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: '〜って聞きました ｜ 〜って言いました',
    formula: 'KK・KS い + って聞きました/言いました ｜ KB・KS な（tanpa な）+ だって聞きました/言いました',
    meaning: 'Saya dengar katanya... ｜ Dia bilang katanya...',
    explanation:
      'Bentuk kutipan lisan kasual dari 〜と. Untuk KK dan KS い langsung ditambah って, sedangkan KB dan KS な wajib memakai だって.',
    examples: [
      { jp: 'あの店はおいしいって聞きました。', id: 'Saya dengar katanya toko itu enak.' },
      { jp: 'たなかさんは、あした休みだって言いました。', id: 'Tanaka bilang katanya besok libur.' },
    ],
    nuanceCallout:
      '〜って聞きました menekankan saya menerima informasi dari sumber luar (pihak sumber bisa dihilangkan), sedangkan 〜って言いました menekankan ucapan langsung dari subjek tertentu (mis. Tanaka).',
  },
  {
    number: 36,
    code: '36',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: 'KB + によって',
    formula: 'Kata Benda + によって、Kalimat',
    meaning: 'Tergantung... / berbeda-beda sesuai...',
    explanation:
      'Menyatakan bahwa suatu keadaan, kebiasaan, harga, atau aturan berubah-ubah bergantung pada faktor kata benda di depannya (negara, musim, orang, waktu, dll.).',
    examples: [
      { jp: '国によって、食べもののあじがちがいます。', id: 'Tergantung negaranya, rasa makanannya berbeda-beda.' },
    ],
  },
  {
    number: 42,
    code: '42',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: 'KK Bentuk て + みてもいいですか',
    formula: 'Kata Kerja Bentuk て + みてもいいですか',
    meaning: 'Bolehkah saya mencoba...?',
    explanation:
      'Gabungan 〜てみる (mencoba) + 〜てもいいですか (meminta izin). Bernuansa sangat sopan saat ingin mencoba melakukan sesuatu terlebih dulu (misalnya mencoba pakaian, sepatu, atau makanan di toko).',
    examples: [
      { jp: 'このくつをはいてみてもいいですか。', id: 'Bolehkah saya mencoba memakai sepatu ini?' },
    ],
  },
  {
    number: 43,
    code: '43',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: 'KK ます / KS い / KS な + すぎます',
    formula: 'KK（hapus ます）／ KS い（hapus い）／ KS な（tanpa な）+ すぎます',
    meaning: 'Terlalu... / berlebihan',
    explanation:
      'Menyatakan bahwa tindakan atau sifat sudah melewati batas wajar, umumnya berkonotasi negatif atau kurang baik.',
    examples: [
      { jp: 'きのう、ごはんを食べすぎました。', id: 'Kemarin saya makan terlalu banyak.' },
      { jp: 'このへやは、あつすぎます。', id: 'Ruangan ini terlalu panas.' },
      { jp: 'ここは、しずかすぎます。', id: 'Di sini terlalu sepi.' },
    ],
  },
  {
    number: 44,
    code: '44',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: '〜かもしれません ｜ 〜かもしれない（〜かも）',
    formula: 'KK（Bentuk Biasa）・KS い・KS な（tanpa だ）・KB（tanpa だ）+ かもしれません',
    meaning: 'Mungkin... (dugaan belum pasti)',
    explanation:
      'Menyatakan kemungkinan atau dugaan yang tingkat kepastiannya sedang/rendah (sekitar 50% atau kurang). KB dan KS な tidak memakai だ sebelum かもしれません. Versi sangat kasualnya cukup diakhiri 〜かも.',
    examples: [
      { jp: 'あしたは、雨がふるかもしれません。', id: 'Besok mungkin hujan akan turun.' },
      { jp: 'あしたは、休みかも。', id: 'Besok mungkin libur, sih.' },
    ],
  },
  {
    number: 45,
    code: '45',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: 'KK Bentuk Kamus + まで',
    formula: 'Kata Kerja Bentuk Kamus（atau Kata Benda waktu/tempat）+ まで',
    meaning: 'Sampai...',
    explanation:
      'Memakai まで sebagai batas akhir waktu berupa kejadian atau aksi (diikuti kata kerja bentuk kamus, bukan hanya kata benda waktu).',
    examples: [
      { jp: '電車が来るまで、ここでまちます。', id: 'Saya menunggu di sini sampai kereta datang.' },
    ],
  },
  {
    number: 46,
    code: '46',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: 'KK Bentuk ます + やすい ｜ KK Bentuk ます + にくい',
    formula: 'Kata Kerja Bentuk ます（hapus ます）+ やすい（mudah）／ にくい（sulit）',
    meaning: 'Mudah di-... ｜ Sulit di-...',
    explanation:
      'Menyatakan seberapa mudah atau sulit suatu objek/aksi untuk dilakukan (biasanya karena kualitas alat atau kondisinya). Setelah disambung, keduanya berubah menjadi Kata Sifat-i (やすい, にくい).',
    examples: [
      { jp: 'このペンは書きやすいです。', id: 'Pena ini mudah dipakai menulis.' },
      { jp: 'このくつは、あるきにくいです。', id: 'Sepatu ini sulit/tidak nyaman dipakai berjalan.' },
    ],
    nuanceCallout:
      '〜やすい menekankan sifat yang lancar/nyaman secara praktis, sedangkan 〜にくい kebalikannya (keras/ribet/tidak nyaman dilakukan, bukan berarti mustahil sama sekali).',
  },
  {
    number: 50,
    code: '50',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: 'KS い → く ｜ KS な → に + Kata Kerja',
    formula: 'KS い（ganti い → く） ／ KS な（ganti な → に）+ Kata Kerja',
    meaning: 'Melakukan aksi dengan (cara yang)...',
    explanation:
      'Mengubah kata sifat menjadi kata keterangan (adverbia) yang menjelaskan bagaimana suatu kata kerja dilakukan (KS い ganti い → く, KS な ganti な → に).',
    examples: [
      { jp: '大きく書きます。', id: 'Menulis dengan besar.' },
      { jp: 'しずかに話します。', id: 'Berbicara dengan tenang/pelan.' },
    ],
  },
  {
    number: 59,
    code: '59',
    groupId: 'STANDALONE',
    groupLabel: 'Berdiri Sendiri',
    titleJp: '〜かどうか',
    formula: 'KK（Bentuk Biasa）・KS い・KS な（tanpa だ）・KB（tanpa だ）+ かどうか + 分かりません / 知っていますか',
    meaning: 'Apakah... atau tidak',
    explanation:
      'Menyematkan pertanyaan ya/tidak ke dalam satu kalimat yang lebih besar, biasanya diakhiri わかりません, しっていますか, atau 確認します (KB dan KS な tidak memakai だ sebelum かどうか).',
    examples: [
      { jp: 'あした雨がふるかどうか、わかりません。', id: 'Saya tidak tahu apakah besok hujan atau tidak.' },
      { jp: 'この店がおいしいかどうか、しっていますか。', id: 'Apakah kamu tahu toko ini enak atau tidak?' },
    ],
  },
];

export const VERB_CONJUGATION_ROWS: VerbConjugationRow[] = [
  {
    formName: 'Bentuk Kamus (Dasar)',
    group1: '飲む (nomu) / 行く (iku)',
    group2: '食べる (taberu) / 見る (miru)',
    group3: 'する (suru) / 来る (kuru)',
    usedInDisplay: 'No. 20, 40, 45, 52, 54, 56',
    usedInNumbers: [20, 40, 45, 52, 54, 56],
  },
  {
    formName: 'Bentuk ます (Sopan)',
    group1: '飲みます / 行きます',
    group2: '食べます / 見ます',
    group3: 'します / 来ます（きます）',
    usedInDisplay: 'No. 35, 43, 46',
    usedInNumbers: [35, 43, 46],
  },
  {
    formName: 'Bentuk ない (Negatif)',
    group1: '飲まない / 行かない',
    group2: '食べない / 見ない',
    group3: 'しない / 来ない（こない）',
    usedInDisplay: 'No. 12, 34, 38, 39, 40, 53',
    usedInNumbers: [12, 34, 38, 39, 40, 53],
  },
  {
    formName: 'Bentuk た (Lampau)',
    group1: '飲んだ / 行った',
    group2: '食べた / 見た',
    group3: 'した / 来た（きた）',
    usedInDisplay: 'No. 01, 18, 19, 24, 33, 53',
    usedInNumbers: [1, 18, 19, 24, 33, 53],
  },
  {
    formName: 'Bentuk て (Sambung)',
    group1: '飲んで / 行って',
    group2: '食べて / 見て',
    group3: 'して / 来て（きて）',
    usedInDisplay: 'No. 03, 04, 12, 14, 15, 26, 47, 58, 62–64',
    usedInNumbers: [3, 4, 12, 14, 15, 26, 47, 58, 62, 63, 64],
  },
  {
    formName: 'Bentuk Kemampuan (可能形)',
    group1: '飲める / 行ける (u → eru)',
    group2: '食べられる / 見られる (ru → rareru)',
    group3: 'できる / 来られる（こられる）',
    usedInDisplay: 'No. 16, 21, 22, 40, 57, 60',
    usedInNumbers: [16, 21, 22, 40, 57, 60],
  },
  {
    formName: 'Bentuk Pasif (受け身)',
    group1: '飲まれる / 行かれる (ない → れる)',
    group2: '食べられる / 見られる (ない → られる)',
    group3: 'される / 来られる（こられる）',
    usedInDisplay: 'No. 25',
    usedInNumbers: [25],
  },
  {
    formName: 'Bentuk Syarat (条件形)',
    group1: '飲めば / 行けば (u → eba)',
    group2: '食べれば / 見れば (ru → reba)',
    group3: 'すれば / 来れば（くれば）',
    usedInDisplay: 'No. 37',
    usedInNumbers: [37],
  },
  {
    formName: 'Bentuk Ajakan (意向形)',
    group1: '飲もう / 行こう (u → ou)',
    group2: '食べよう / 見よう (ru → you)',
    group3: 'しよう / 来よう（こよう）',
    usedInDisplay: 'No. 61',
    usedInNumbers: [61],
  },
  {
    formName: 'Bentuk Perintah (命令形)',
    group1: '飲め / 行け (u → e)',
    group2: '食べろ / 見ろ (ru → ro)',
    group3: 'しろ / 来い（こい）',
    usedInDisplay: 'No. 55',
    usedInNumbers: [55],
  },
  {
    formName: 'Larangan Keras (禁止形)',
    group1: '飲むな / 行くな (Kamus + な)',
    group2: '食べるな / 見るな (Kamus + な)',
    group3: 'するな / 来るな（くるな）',
    usedInDisplay: 'No. 55',
    usedInNumbers: [55],
  },
];
