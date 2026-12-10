import type { Question } from '../src/types/jft.ts';

const PTS_MOJI_GOI = 48 / 17;
const PTS_KAIWA = 48 / 13;
const PTS_CHOKAI = 66 / 10;
const PTS_DOKKAI = 88 / 12;

export const STEP_1_METADATA = {
  stepNumber: 1,
  title: 'STEP 1 — 24NOV KOUEN ORIMASU - SEPT',
  subtitle: '52 Soal (Moji Goi, Kaiwa Hyougen, Chōkai, Dokkai) · 60 Menit · Lulus ≥ 220/250',
  durationMinutes: 60,
  passingScore: 220,
  maxScore: 250,
};

export const STEP_1_QUESTIONS: Question[] = [
  // ==================== 1. MOJI GOI (17 SOAL) ====================
  {
    id: 's1-mg-01',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '1. イラストを見て、正しい言葉を選んでください。',
    imageUrl: '/assets/step1/mg_01_car_exit.jpg',
    imageCaption: 'Ilustrasi seorang pria keluar dari mobil hitam',
    imageQualityMode: 'original_hd',
    options: ['おります', 'のります', 'はいります'],
    correctIndex: 0,
    explanation:
      'Gambar menunjukkan seorang pria sedang turun/keluar dari mobil. Kata kerja yang tepat adalah 「おります」 (降りる) yang berarti turun dari kendaraan.',
    wrongReasons: {
      B: '「のります」 (乗ります) berarti naik ke kendaraan, berkebalikan dengan arah gerakan keluar mobil pada gambar.',
      C: '「はいります」 (入ります) berarti masuk ke dalam ruangan/tempat, bukan turun dari mobil.',
    },
  },
  {
    id: 's1-mg-02',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '2. イラストを見て、正しい言葉を選んでください。',
    imageUrl: '/assets/step1/mg_02_kouen_park.jpg',
    imageCaption: 'Ilustrasi taman kota bertuliskan KOUEN',
    imageQualityMode: 'original_hd',
    options: ['医者', '台風', '公園'],
    correctIndex: 2,
    explanation:
      'Gambar menampilkan taman dengan perosotan, ayunan, bangku taman, dan papan batu bertuliskan "KOUEN". Kanji untuk taman (こうえん) adalah 「公園」.',
    wrongReasons: {
      A: '「医者」 (いしゃ) berarti dokter, tidak sesuai dengan gambar taman.',
      B: '「台風」 (たいふう) berarti topan/angin ribut, tidak sesuai dengan gambar taman cerah.',
    },
  },
  {
    id: 's1-mg-03',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '3. イラストを見て、正しい言葉を選んでください。',
    imageUrl: '/assets/step1/mg_03_tire_wheel.jpg',
    imageCaption: 'Foto ban mobil berbentuk bulat',
    imageQualityMode: 'original_hd',
    options: ['寒い', '丸い', '低い'],
    correctIndex: 1,
    explanation:
      'Gambar menampilkan sebuah ban mobil yang berbentuk bulat/bundar. Kata sifat yang berarti bulat adalah 「丸い」 (まるい).',
    wrongReasons: {
      A: '「寒い」 (さむい) berarti dingin (cuaca), tidak menggambarkan bentuk ban.',
      C: '「低い」 (ひくい) berarti rendah/pendek, bukan bulat.',
    },
  },
  {
    id: 's1-mg-04',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '4. イラストを見て、正しい言葉を選んでください。',
    imageUrl: '/assets/step1/mg_04_student_class.jpg',
    imageCaption: 'Ilustrasi murid mengangkat tangan di kelas',
    imageQualityMode: 'original_hd',
    options: ['学生', '学校', '先生'],
    correctIndex: 0,
    explanation:
      'Gambar menunjukkan seorang murid/pelajar berseragam sedang duduk di meja belajar dan mengangkat tangan di kelas. Kata yang tepat adalah 「学生」 (がくせい = pelajar/murid).',
    wrongReasons: {
      B: '「学校」 (がっこう) merujuk pada gedung/institusi sekolah secara keseluruhan, bukan sosok muridnya.',
      C: '「先生」 (せんせい) berarti guru, sedangkan tokoh di gambar adalah murid.',
    },
  },
  {
    id: 's1-mg-05',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '5. イラストを見て、正しい言葉を選んでください。',
    imageUrl: '/assets/step1/mg_05_airplane.jpg',
    imageCaption: 'Ilustrasi pesawat terbang di langit',
    imageQualityMode: 'original_hd',
    options: ['ひこうき', 'びこうき', 'ひごうき'],
    correctIndex: 0,
    explanation:
      'Gambar menunjukkan pesawat terbang. Dalam bahasa Jepang, pesawat terbang (飛行機) dibaca 「ひこうき」 (hikōki) tanpa dakuten.',
    wrongReasons: {
      B: '「びこうき」 salah penulisan karena memakai bunyi 「び」 (b) pada awal kata; yang benar adalah 「ひ」.',
      C: '「ひごうき」 salah penulisan karena suku kata kedua memakai 「ご」 (g), seharusnya 「こ」 (k).',
    },
  },
  {
    id: 's1-mg-06',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '6. イラストを見て、正しい言葉を選んでください。',
    imageUrl: '/assets/step1/mg_06_yakitori_grill.jpg',
    imageCaption: 'Ilustrasi memanggang tusuk daging dan sayur',
    imageQualityMode: 'original_hd',
    options: ['焼きます', '予約します', '好きます'],
    correctIndex: 0,
    explanation:
      'Gambar menunjukkan tangan mengoleskan saus pada sate daging dan sayuran yang sedang dipanggang di atas bara api. Kata kerja memanggang adalah 「焼きます」 (やきます).',
    wrongReasons: {
      B: '「予約します」 (よやくします) berarti memesan/reservasi, tidak sesuai dengan gambar memasak.',
      C: '「好きます」 tidak lazim dipakai untuk kegiatan memanggang (kata sifatnya adalah 好きです = suka).',
    },
  },
  {
    id: 's1-mg-07',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '7. イラストを見て、正しい言葉を選んでください。',
    imageUrl: '/assets/step1/mg_07_typhoon.jpg',
    imageCaption: 'Ilustrasi badai topan di pesisir',
    imageQualityMode: 'original_hd',
    options: ['台風', '風', '竜巻'],
    correctIndex: 0,
    explanation:
      'Gambar menampilkan pusaran badai besar beserta papan peringatan bertuliskan 「台風接近中」 (Topan mendekat). Kata yang tepat adalah 「台風」 (たいふう).',
    wrongReasons: {
      B: '「風」 (かぜ) hanya berarti angin biasa, kurang tepat untuk bencana badai topan pada gambar.',
      C: '「竜巻」 (たつまき) berarti angin puting beliung/tornado darat, sedangkan papan di gambar menulis 「台風」.',
    },
  },
  {
    id: 's1-mg-08',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '8. 近所',
    highlightTargets: ['近所'],
    options: ['きんじょう', 'きんじよう', 'きんじょ'],
    correctIndex: 2,
    explanation:
      'Kanji 「近所」 (lingkungan sekitar / tetangga) dibaca 「きんじょ」 (kinjo), menggunakan vokal pendek 「じょ」.',
    wrongReasons: {
      A: '「きんじょう」 salah karena menambahkan vokal panjang 「う」 di akhir.',
      B: '「きんじよう」 salah karena huruf 「よ」 ditulis besar (jiyou), seharusnya yo kecil 「じょ」.',
    },
  },
  {
    id: 's1-mg-09',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '9. 9 月',
    highlightTargets: ['9 月'],
    options: ['しちがつ', 'さんがつ', 'くがつ'],
    correctIndex: 2,
    explanation:
      'Bulan ke-9 (September) dalam bahasa Jepang dibaca 「くがつ」 (kugatsu), bukan kyūgatsu.',
    wrongReasons: {
      A: '「しちがつ」 adalah cara baca untuk 7月 (bulan Juli).',
      B: '「さんがつ」 adalah cara baca untuk 3月 (bulan Maret).',
    },
  },
  {
    id: 's1-mg-10',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '10. すみません、質問してもいいですか',
    highlightTargets: ['質問'],
    options: ['しつもん', 'じかん', 'にち'],
    correctIndex: 0,
    explanation:
      'Kanji 「質問」 dibaca 「しつもん」 (shitsumon) yang berarti pertanyaan ("Permisi, bolehkah saya bertanya?").',
    wrongReasons: {
      B: '「じかん」 adalah cara baca kanji 「時間」 (waktu/jam).',
      C: '「にち」 adalah cara baca kanji 「日」 (hari/tanggal).',
    },
  },
  {
    id: 's1-mg-11',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '11. _______をきます',
    options: ['ずぼん', 'ぼうし', 'ふく'],
    correctIndex: 2,
    explanation:
      'Kata kerja 「きます」 (着ます) digunakan untuk mengenakan baju/pakaian tubuh bagian atas seperti 「ふく」 (服 = baju/pakaian).',
    wrongReasons: {
      A: '「ずぼん」 (celana) memakai kata kerja 「はきます」, bukan 「きます」.',
      B: '「ぼうし」 (topi) memakai kata kerja 「かぶります」, bukan 「きます」.',
    },
  },
  {
    id: 's1-mg-12',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '12. 牛肉は好きですが、魚は________',
    options: ['さらいです', 'すきです', 'すきじゃないです'],
    correctIndex: 2,
    explanation:
      'Partikel 「が」 menyatakan pertentangan ("Saya suka daging sapi, TETAPI ikan ..."). Maka pilihan yang sesuai adalah bentuk negatif 「すきじゃないです」 (tidak suka).',
    wrongReasons: {
      A: '「さらいです」 adalah bentuk salah ketik/bukan kata sifat yang tepat (kata yang benar adalah きらいです).',
      B: '「すきです」 bermakna positif, tidak cocok dengan pola pertentangan 「〜は好きですが、〜は…」.',
    },
  },
  {
    id: 's1-mg-13',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '13. おとうさんはこのきかいのつかい方を教えてくれた______まだわかりません',
    options: ['ので', 'のに', 'のは'],
    correctIndex: 1,
    explanation:
      'Pola 「〜のに」 menyatakan kontras/kekecewaan ("padahal sudah diajarkan cara pakai mesin ini oleh ayah, tetapi masih belum paham").',
    wrongReasons: {
      A: '「ので」 menyatakan sebab-akibat ("karena"), sehingga maknanya menjadi janggal ("karena sudah diajari, jadi tidak paham").',
      C: '「のは」 berfungsi sebagai pembentuk frasa nomina ("hal yang..."), bukan kata hubung pertentangan.',
    },
  },
  {
    id: 's1-mg-14',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '14. 夏は暑いので、うすいふくを_______',
    options: ['きる', 'かぶる', 'はく'],
    correctIndex: 0,
    explanation:
      'Untuk kata benda 「ふく」 (baju/pakaian), kata kerja memakai yang benar adalah 「きる」 (着る).',
    wrongReasons: {
      B: '「かぶる」 hanya digunakan untuk benda yang dipakai di kepala seperti topi (ぼうし).',
      C: '「はく」 hanya digunakan untuk bawahan atau alas kaki seperti celana (ずぼん), rok, atau sepatu.',
    },
  },
  {
    id: 's1-mg-15',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '15. 今は________にいます',
    options: ['店', '机', 'たべて'],
    correctIndex: 0,
    explanation:
      'Partikel 「にいます」 membutuhkan kata benda lokasi tempat seseorang berada. 「店」 (みせ = toko) adalah kata tempat yang tepat ("Sekarang ada di toko").',
    wrongReasons: {
      B: '「机」 (つくえ = meja) adalah benda perabot, tidak wajar mengatakan orang berada di dalam meja tanpa kata posisi (うえ/した).',
      C: '「たべて」 adalah kata kerja bentuk-te ("makan"), bukan kata benda lokasi untuk 「〜にいます」.',
    },
  },
  {
    id: 's1-mg-16',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '16. けんこうのために______',
    options: ['うんどうします', 'べんきょうします', 'けっこんします'],
    correctIndex: 0,
    explanation:
      '「けんこうのために」 berarti "demi kesehatan". Aktivitas yang paling sesuai adalah 「うんどうします」 (berolahraga).',
    wrongReasons: {
      B: '「べんきょうします」 berarti belajar, tidak berkaitan langsung dengan menjaga kesehatan fisik.',
      C: '「けっこんします」 berarti menikah, tidak sesuai dengan konteks kalimat.',
    },
  },
  {
    id: 's1-mg-17',
    stepNumber: 1,
    section: 'MOJI_GOI',
    points: PTS_MOJI_GOI,
    promptJp: '17. こどものときギターを______',
    options: ['ならいました', 'はたらきました', 'おりました'],
    correctIndex: 0,
    explanation:
      '「ならいました」 (習いました) berarti telah belajar/kursus (dari guru/pelatih), sangat tepat untuk konteks belajar gitar waktu kecil.',
    wrongReasons: {
      B: '「はたらきました」 (働きました) berarti bekerja, tidak cocok dengan objek 「ギターを」.',
      C: '「おりました」 (降りました) berarti turun (dari kendaraan), tidak cocok dengan 「ギターを」.',
    },
  },

  // ==================== 2. KAIWA HYOUGEN (13 SOAL) ====================
  {
    id: 's1-kh-01',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '1. この きかい の つかいかた______すぎて わかりません',
    options: ['かんたん', 'ふくざつ', 'きれい'],
    correctIndex: 1,
    explanation:
      'Karena akhir kalimat menyatakan 「わかりません」 (tidak mengerti), maka alasan yang tepat adalah cara pakai mesin ini terlalu rumit: 「ふくざつすぎて」 (複雑すぎて).',
    wrongReasons: {
      A: '「かんたん」 berarti mudah/sederhana; jika terlalu mudah justru seharusnya langsung paham, bukan 「わかりません」.',
      C: '「きれい」 berarti bersih/indah, tidak menjelaskan mengapa cara pakai mesin sulit dimengerti.',
    },
  },
  {
    id: 's1-kh-02',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '2. けんこうのために_____して、だからげんきになります',
    options: ['運動', '勉強', '結婚'],
    correctIndex: 0,
    explanation:
      '「運動して」 (うんどうして = berolahraga) demi kesehatan (けんこうのために), sehingga menjadi sehat dan bugar (げんきになります).',
    wrongReasons: {
      B: '「勉強」 (べんきょう = belajar) tidak membuat tubuh sehat secara langsung seperti olahraga.',
      C: '「結婚」 (けっこん = menikah) tidak sesuai dengan konteks kalimat menjaga kesehatan.',
    },
  },
  {
    id: 's1-kh-03',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '3. 私は小さいころギターを______',
    options: ['習いました。', '働きました', '料理した'],
    correctIndex: 0,
    explanation:
      '「習いました。」 (ならいました = telah belajar/les) merupakan bentuk sopan lampau yang tepat untuk menyatakan belajar bermain gitar sewaktu kecil.',
    wrongReasons: {
      B: '「働きました」 berarti bekerja, tidak tepat dipasangkan dengan objek 「ギターを」.',
      C: '「料理した」 berarti memasak (bentuk biasa), bukan untuk gitar dan tidak konsisten dengan gaya bahasa 「私・ます」.',
    },
  },
  {
    id: 's1-kh-04',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '4. A：明日どこで ________\nB：駅の前で あいましょう',
    options: ['行きますか', 'あいますか', '食べますか'],
    correctIndex: 1,
    explanation:
      'Karena B menjawab 「駅の前であいましょう」 (Mari bertemu di depan stasiun), maka A menanyakan di mana akan bertemu: 「どこであいますか」 (会いますか).',
    wrongReasons: {
      A: '「行きますか」 berarti pergi, tidak berpasangan dengan ajakan bertemu 「あいましょう」 pada jawaban B.',
      C: '「食べますか」 berarti makan, tidak sesuai dengan respons B yang mengajak bertemu di depan stasiun.',
    },
  },
  {
    id: 's1-kh-05',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '5. A：結婚のおいわいに どんなもの が いいですか。\nB：赤いものが ______と思います',
    options: ['もらう', 'つかう', 'あげる'],
    correctIndex: 1,
    explanation:
      'Sesuai kunci jawaban pada materi paket ini, pilihan yang ditetapkan benar adalah 「つかう」 (B).',
    wrongReasons: {
      A: '「もらう」 (menerima) tidak dipilih sebagai kunci pada butir soal paket ini.',
      C: '「あげる」 (memberi) bukan opsi yang ditandai sebagai kunci pada lembar soal paket ini.',
    },
  },
  {
    id: 's1-kh-06',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '6. 飲み物をつくえのうえに_______だめですよう',
    options: ['おいし', 'おいじゃ', 'おいちゃ'],
    correctIndex: 2,
    explanation:
      'Pola 「〜てはだめ」 dalam percakapan lisan berubah menjadi 「〜ちゃだめ」. Dari kata kerja 「おく」 (meletakkan) → 「おいては」 → 「おいちゃ」(だめ).',
    wrongReasons: {
      A: '「おいし」 berarti enak/lezat, tidak bisa dipakai untuk pola larangan 「〜ちゃだめ」.',
      B: '「おいじゃ」 memakai dakuten 「じゃ」 yang hanya muncul dari bentuk 「〜で」 (misal のんじゃ), bukan 「おいて」.',
    },
  },
  {
    id: 's1-kh-07',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '7. タイのコンサートは________',
    options: ['どしたんですか', 'どうでしたか', 'どしらですか'],
    correctIndex: 1,
    explanation:
      'Untuk menanyakan bagaimana keadaan/kesan suatu acara yang sudah berlangsung ("Bagaimana konser di Thailand?"), digunakan 「どうでしたか」.',
    wrongReasons: {
      A: '「どしたんですか」 (bentuk yang benar: どうしたんですか) digunakan untuk menanyakan ada masalah/kejadian apa pada seseorang.',
      C: '「どしらですか」 adalah kata yang tidak valid (salah tulis dari どちらですか = yang mana).',
    },
  },
  {
    id: 's1-kh-08',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '8. A : ワンさんそのかばんはおもそうです、手伝いましょうか\nB : いいえ、大丈夫です。_______',
    options: ['ありがとうございます', 'いってきます', 'おだいじに'],
    correctIndex: 0,
    explanation:
      'Saat menolak tawaran bantuan secara sopan ("Tidak, tidak apa-apa"), kita tetap mengucapkan terima kasih atas niat baiknya: 「ありがとうございます」.',
    wrongReasons: {
      B: '「いってきます」 adalah salam saat hendak berangkat keluar rumah, tidak cocok untuk merespons tawaran bantuan.',
      C: '「おだいじに」 diucapkan kepada orang yang sedang sakit/terluka agar cepat sembuh.',
    },
  },
  {
    id: 's1-kh-09',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '9. A: せんたくきがこわれてしまいました\nB: たいへんですね\nA: _________',
    options: ['それでお願いがあるんですが', 'よろしくおねがいします', 'どぞ'],
    correctIndex: 0,
    explanation:
      'Setelah menjelaskan masalah ("mesin cuci rusak") dan B bersimpati, A menyambung dengan ungkapan pengantar permintaan tolong: 「それでお願いがあるんですが」 ("Oleh karena itu, saya ada permintaan tolong...").',
    wrongReasons: {
      B: '「よろしくおねがいします」 dipakai di akhir setelah menjelaskan permintaan atau saat perkenalan, bukan pembuka sebelum menyampaikan maksud.',
      C: '「どぞ」 (bentuk yang benar: どうぞ = silakan) tidak tepat untuk memulai permintaan bantuan.',
    },
  },
  {
    id: 's1-kh-10',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '10. A： あなた、風邪をひいたんですか？\nB： はい、ちょっと熱があって、頭も痛いです…。\nA： ＿＿＿＿＿。',
    options: ['お大事に', 'お疲れ様', '気をつけて'],
    correctIndex: 0,
    explanation:
      '「お大事に」 (おだいじに) adalah ungkapan standar dalam bahasa Jepang untuk mendoakan orang yang sedang sakit agar lekas sembuh.',
    wrongReasons: {
      B: '「お疲れ様」 (おつかれさま) diucapkan untuk mengapresiasi orang yang telah bekerja/beraktivitas, bukan khusus orang sakit.',
      C: '「気をつけて」 berarti "hati-hati" (misalnya di jalan), bukan ucapan utama untuk orang demam.',
    },
  },
  {
    id: 's1-kh-11',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '11. A： いつもお忙しいところ、お手伝いしていただいてありがとうございます。\nB： ＿＿＿＿＿。これからもよろしくお願いします',
    options: ['お世話になっています', 'いえいえ、どうも', 'ごめんなさい'],
    correctIndex: 0,
    explanation:
      'Sesuai kunci jawaban pada materi paket ini, frasa 「お世話になっています」 (おせわになっています = saya pun selalu dibantu oleh Anda) ditandai sebagai jawaban benar untuk melengkapi salam saling menghargai di lingkungan kerja.',
    wrongReasons: {
      B: '「いえいえ、どうも」 bukan pilihan kunci jawaban yang ditetapkan pada soal ini.',
      C: '「ごめんなさい」 berarti "maaf", tidak tepat digunakan untuk membalas ucapan terima kasih.',
    },
  },
  {
    id: 's1-kh-12',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '12. A : おおさかがとっても楽しいかったです、。_________\nB : じゃ、こんどいってみます',
    options: ['ぜひ行ってみてください', '行きませんか', '行きましょう'],
    correctIndex: 0,
    explanation:
      'Karena B merespons 「じゃ、こんどいってみます」 ("Baiklah, lain kali saya coba pergi"), berarti A baru saja menyarankan dengan 「ぜひ行ってみてください」 ("Cobalah pergi ke sana!").',
    wrongReasons: {
      B: '「行きませんか」 adalah ajakan pergi bersama ("Maukah pergi bersama?"), kurang cocok dengan balasan B yang mencoba pergi sendiri nanti.',
      C: '「行きましょう」 berarti "Ayo kita pergi bersama", tidak cocok dengan balasan B 「いってみます」.',
    },
  },
  {
    id: 's1-kh-13',
    stepNumber: 1,
    section: 'KAIWA_HYOGEN',
    points: PTS_KAIWA,
    promptJp: '13. A： あなた、今タバコを吸っていますね？\nB： はい、でもこの電子タバコは、_________。\nA： え、そうなんですか。',
    options: ['すってるのに使います', '使っているのに', 'すっているので'],
    correctIndex: 0,
    explanation:
      'Sesuai kunci jawaban pada paket simulasi ini, pilihan A 「すってるのに使います」 adalah jawaban yang benar.',
    wrongReasons: {
      B: '「使っているのに」 adalah frasa gantung tanpa predikat akhir sebelum titik kalimat.',
      C: '「すっているので」 berarti "karena sedang menghisap", kalimatnya terputus sebelum akhir.',
    },
  },

  // ==================== 3. CHOUKAI (10 SOAL AUDIO MP3 ASLI) ====================
  {
    id: 's1-ch-01',
    stepNumber: 1,
    section: 'CHOKAI',
    points: PTS_CHOKAI,
    promptJp: '1. 女の人はこれからどこへ行きますか。',
    imageUrl: '/assets/step1/ch_01_map.png',
    imageCaption: 'Peta jalan dengan jembatan merah, dua persimpangan, serta titik A, B, C, D',
    imageQualityMode: 'original_hd',
    audioUrl: '/assets/step1/audio/chokai_01.mp3',
    audioScriptJp:
      '女：「すみません、ちょっと道を教えてくれませんか。図書館はどこですか。」\n男：「図書館なら、2つ目の交差点を右に曲がると左側にありますよ。」\n女：「え？すぐそこを右に曲がるんじゃないですか。」\n男：「いえ、1つ目の交差点じゃありません。もう少し先です。」\n女：「わかりました。あの赤い橋を渡らなくてもいいですか。」\n男：「はい。橋の方へ行かないでくださいね。」\n女：「歩いて何分ぐらいかかりますか。」\n男：「ここから10分ぐらいですよ。」\n女：「ありがとうございます。行ってみます。」',
    audioScriptId:
      'Wanita: "Permisi, bisakah beri tahu jalan? Perpustakaan di mana?" | Pria: "Kalau perpustakaan, belok kanan di persimpangan kedua lalu ada di sebelah kiri." | Wanita: "Eh? Bukan belok kanan tepat di depan sana?" | Pria: "Bukan, bukan persimpangan pertama. Lebih maju sedikit." | Wanita: "Mengerti. Apakah tidak perlu menyeberangi jembatan merah itu?" | Pria: "Ya. Tolong jangan pergi ke arah jembatan ya." | Wanita: "Kira-kira berapa menit jalan kaki?" | Pria: "Dari sini sekitar 10 menit."',
    maxAudioPlays: 2,
    options: ['A', 'D', 'C'],
    correctIndex: 2,
    explanation:
      'Dalam audio asli, pria menjelaskan bahwa perpustakaan dicapai dengan berjalan lurus melewati persimpangan pertama lalu belok kanan di persimpangan kedua (tidak menyeberangi jembatan merah). Sesuai kunci jawaban pada paket soal ini, pilihan yang ditetapkan benar adalah C.',
    wrongReasons: {
      A: 'Titik A berada di sisi jalan sebelum persimpangan kedua dan tidak sesuai kunci paket soal ini.',
      B: 'Titik D berada di sebelah kiri setelah jembatan merah, padahal dalam audio dilarang menuju ke arah jembatan (「橋の方へ行かないでくださいね」).',
    },
  },
  {
    id: 's1-ch-02',
    stepNumber: 1,
    section: 'CHOKAI',
    points: PTS_CHOKAI,
    promptJp: '2. エリさの子どもは何歳ですか。',
    imageUrl: '/assets/step1/ch_02_erisa_child.jpg',
    imageCaption: 'Foto anak bersama kerabat/tetangga',
    imageQualityMode: 'original_hd',
    audioUrl: '/assets/step1/audio/chokai_02.mp3',
    audioScriptJp:
      '女A：「エリサさん、その写真の子ども、とてもかわいいですね。」\nエリサ：「ありがとうございます。私の姉の子どもですよ。」\n女A：「まだ小さいですね。1歳ですか。」\nエリサ：「いいえ、1歳じゃありません。よくしゃべりますよ。」\n女A：「じゃあ、後ろにいる8歳の女の子ですか。」\nエリサ：「あの大きい子は近所の子どもです。一緒に遊んでいるんです。」\n女A：「あ、そうなんですか。じゃあ、エリサさんの娘さんは？」\nエリサ：「この子は今、4歳になったばかりです。」\n女A：「そうですか。元気でいいですね。」',
    audioScriptId:
      'Teman: "Erisa, anak di foto itu lucu sekali ya." | Erisa: "Terima kasih. Itu anak kakak perempuan saya." | Teman: "Masih kecil ya. 1 tahun?" | Erisa: "Bukan, bukan 1 tahun. Sudah pintar bicara." | Teman: "Kalau begitu anak perempuan 8 tahun yang di belakang?" | Erisa: "Anak yang besar itu anak tetangga. Mereka sedang main bersama." | Teman: "Oh begitu. Lalu putri Erisa?" | Erisa: "Anak ini baru saja berumur 4 tahun (4歳になったばかり)."',
    maxAudioPlays: 2,
    options: ['1さい', '4さい', '8さい'],
    correctIndex: 1,
    explanation:
      'Di akhir percakapan, ketika ditanya tentang putrinya, Erisa menjawab: 「この子は今、4歳になったばかりです」 ("Anak ini baru saja berusia 4 tahun / 4さい").',
    wrongReasons: {
      A: '「1さい」 disangkal langsung oleh Erisa (「いいえ、1歳じゃありません」) karena anak itu sudah banyak bicara.',
      C: '「8さい」 adalah anak tetangga yang ada di bagian belakang (「あの大きい子は近所の子どもです」), bukan anak Erisa.',
    },
  },
  {
    id: 's1-ch-03',
    stepNumber: 1,
    section: 'CHOKAI',
    points: PTS_CHOKAI,
    promptJp: '3. 女のひとはどして秋がすきですか',
    audioUrl: '/assets/step1/audio/chokai_03.mp3',
    audioScriptJp:
      '男：「アニさんは日本の季節の中でいつが一番好きですか。」\nアニ：「私は秋が一番好きですね。」\n男：「どうしてですか。天気がいいからですか。」\nアニ：「天気もいいですが、秋は食べ物が美味しいですから。特に果物がたくさんあって、大好きです。」\n男：「へえ、果物ですか。私は甘いお菓子やミルクが好きですが。」\nアニ：「お菓子もいいですが、秋はリンゴやブドウが美味しいんですよ。」\n男：「そうですね。スーパーにもたくさんありますね。」\nアニ：「ええ、安くなりますから毎日食べています。」\n男：「私も今度買ってみます。」',
    audioScriptId:
      'Pria: "Ani, di antara musim Jepang mana yang paling kamu suka?" | Ani: "Saya paling suka musim gugur." | Pria: "Kenapa? Karena cuacanya bagus?" | Ani: "Cuacanya juga bagus, tapi karena di musim gugur makanannya enak. Terutama banyak buah-buahan (果物), saya sangat suka. Apel dan anggur sangat enak." | Pria: "Oh buah-buahan ya. Kalau saya suka camilan manis dan susu."',
    maxAudioPlays: 2,
    options: ['', '', ''],
    optionImages: [
      '/assets/step1/ch_03_opt_a_fruit.jpg',
      '/assets/step1/ch_03_opt_b_snacks.jpg',
      '/assets/step1/ch_03_opt_c_milk.jpg',
    ],
    correctIndex: 0,
    explanation:
      'Ani mengatakan ia paling menyukai musim gugur karena makanannya enak, terutama banyak buah-buahan (果物) seperti apel dan anggur — sesuai gambar keranjang buah pada pilihan A.',
    wrongReasons: {
      B: 'Gambar B adalah camilan manis (甘いお菓子), yang disukai oleh lawan bicara pria, bukan alasan Ani menyukai musim gugur.',
      C: 'Gambar C adalah susu (ミルク), yang juga merupakan kesukaan si pria dalam percakapan, bukan alasan Ani.',
    },
  },
  {
    id: 's1-ch-04',
    stepNumber: 1,
    section: 'CHOKAI',
    points: PTS_CHOKAI,
    promptJp: '4. 男のひとはどんな食べものをよやくしますか ?',
    audioUrl: '/assets/step1/audio/chokai_04.mp3',
    audioScriptJp:
      '男：「もしもし、桜レストランですか。今日の夜、2人で食事に行きたいんですが。」\n店員：「はい、ありがとうございます。ご注文はお決まりですか。」\n男：「えっと、お寿司をお願いできますか。」\n店員：「申し訳ありません。今日は新鮮な魚がもう終わってしまいました。」\n男：「そうですか。」\n店員：「じゃあ、温かい麺の料理はどうですか。うどんとそばがございますが、いかがでしょうか。」\n男：「うーん、麺は昨日食べましたから、やっぱりご飯のセットがいいです。」\n店員：「かしこまりました。では、天ぷらとご飯のセットはいかがですか。」\n男：「あ、いいですね。それにします。」\n店員：「承知いたしました。お待ちしております。」',
    audioScriptId:
      'Pria: "Halo, Restoran Sakura? Malam ini kami berdua ingin makan di sana." | Staf: "Ya, sudah menentukan pesanan?" | Pria: "Bisa pesan sushi?" | Staf: "Maaf, hari ini ikan segarnya sudah habis." | Staf: "Bagaimana dengan hidangan mi hangat? Ada udon dan soba." | Pria: "Hmm, mi sudah saya makan kemarin, jadi lebih baik set nasi." | Staf: "Kalau begitu bagaimana set tempura dan nasi (天ぷらとご飯)?" | Pria: "Ah, bagus itu. Saya pesan itu."',
    maxAudioPlays: 2,
    options: ['天ぷらとご飯', '麺', 'すし'],
    correctIndex: 0,
    explanation:
      'Sushi (ikan segar) sudah habis, dan mi sudah dimakan kemarin. Akhirnya pria menyetujui tawaran 「天ぷらとご飯のセット」 ("Ah, bagus itu. Saya pesan itu" / それにします).',
    wrongReasons: {
      B: '「麺」 (mi udon/soba) ditolak oleh pria karena ia sudah makan mi kemarin (「麺は昨日食べましたから」).',
      C: '「すし」 (sushi) tidak jadi dipesan karena stok ikan segar hari itu sudah habis (「新鮮な魚がもう終わってしまいました」).',
    },
  },
  {
    id: 's1-ch-05',
    stepNumber: 1,
    section: 'CHOKAI',
    points: PTS_CHOKAI,
    promptJp: '5. 【問題 5-6】\n女は男に何を持ってくるように言いますか？',
    audioUrl: '/assets/step1/audio/chokai_05.mp3',
    audioScriptJp:
      '女：「もうすぐ会議が始まりますね。机の上に道具を準備しましょうか。」\n男：「はい、お願いします。助かります。」\n女：「何を出しましょうか。絵を描くための鉛筆がいいですか。」\n男：「いいえ、今日の会議では大切な書類にサインをしますから、鉛筆は使えませんよ。」\n女：「わかりました。じゃあ、線を引くための定規はどうですか。」\n男：「それも要りません。ボールペンだけ出しておいてください。」\n女：「かしこまりました。黒いペンですね。えっと、今日は人数が少ないと聞きましたから、2本でいいですか。」\n男：「いいえ、午後から他の部署の人も来ますよ。」\n女：「じゃあ、少し増やして5本ぐらい出しますか。」\n男：「それでも足りないと思います。お客様も来ますから。」\n女：「そうなんですか。じゃあ、いくつ持っていきましょうか。」\n男：「全部で10本準備してください。」\n女：「はい、承知いたしました。机の上に10本並べておきます。」\n男：「よろしくお願いします。」',
    audioScriptId:
      'Wanita: "Sebentar lagi rapat dimulai ya. Mari siapkan perlengkapan di meja." | Wanita: "Bagaimana dengan pensil untuk menggambar?" | Pria: "Tidak, hari ini ada tanda tangan dokumen penting jadi pensil tidak bisa dipakai." | Wanita: "Bagaimana dengan penggaris?" | Pria: "Itu juga tidak perlu. Keluarkan pulpen (ボールペン) saja." | Wanita: "Bagaimana kalau 2 batang?" | Pria: "Tidak, dari departemen lain juga datang." | Wanita: "Kalau begitu 5 batang?" | Pria: "Masih kurang karena ada tamu. Siapkan semuanya 10 batang (10本)."',
    maxAudioPlays: 2,
    options: ['鉛筆. えんぴつ', 'ルーラー', 'ボールペン'],
    correctIndex: 2,
    explanation:
      'Untuk keperluan menandatangani dokumen penting saat rapat, diminta menyiapkan 「ボールペン」 saja (「ボールペンだけ出しておいてください」).',
    wrongReasons: {
      A: '「鉛筆（えんぴつ）」 ditolak karena tidak bisa digunakan untuk menandatangani dokumen penting (「鉛筆は使えませんよ」).',
      B: '「ルーラー」 (penggaris/定規) juga ditolak dalam percakapan (「それも要りません」).',
    },
  },
  {
    id: 's1-ch-06',
    stepNumber: 1,
    section: 'CHOKAI',
    points: PTS_CHOKAI,
    promptJp: '6. 【問題 5-6】\n男はなんぼんもってくるようにもとめられますか',
    audioUrl: '/assets/step1/audio/chokai_06.mp3',
    audioScriptJp:
      '女：「もうすぐ会議が始まりますね。机の上に道具を準備しましょうか。」\n男：「はい、お願いします。助かります。」\n女：「何を出しましょうか。絵を描くための鉛筆がいいですか。」\n男：「いいえ、今日の会議では大切な書類にサインをしますから、鉛筆は使えませんよ。」\n女：「わかりました。じゃあ、線を引くための定規はどうですか。」\n男：「それも要りません。ボールペンだけ出しておいてください。」\n女：「かしこまりました。黒いペンですね。えっと、今日は人数が少ないと聞きましたから、2本でいいですか。」\n男：「いいえ、午後から他の部署の人も来ますよ。」\n女：「じゃあ、少し増やして5本ぐらい出しますか。」\n男：「それでも足りないと思います。お客様も来ますから。」\n女：「そうなんですか。じゃあ、いくつ持っていきましょうか。」\n男：「全部で10本準備してください。」\n女：「はい、承知いたしました。机の上に10本並べておきます。」\n男：「よろしくお願いします。」',
    audioScriptId:
      'Wanita mengusulkan 2 batang (2本), lalu 5 batang (5本), tetapi masih kurang karena orang departemen lain dan tamu akan datang. Akhirnya diminta menyiapkan total 10 batang (全部で10本準備してください).',
    maxAudioPlays: 2,
    options: ['10ぽん', '5ぷん', '2ぽん'],
    correctIndex: 0,
    explanation:
      'Karena pegawai departemen lain dan tamu juga akan hadir, total yang diminta adalah 「全部で10本」 (10ぽん = 10 batang).',
    wrongReasons: {
      B: 'Usulan 5 batang ditolak karena dianggap masih kurang (「それでも足りないと思います」), dan penulisan 「5ぷん」 adalah 5 menit.',
      C: '「2ぽん」 (2 batang) adalah usulan awal yang langsung ditolak karena peserta rapat ternyata lebih banyak.',
    },
  },
  {
    id: 's1-ch-07',
    stepNumber: 1,
    section: 'CHOKAI',
    points: PTS_CHOKAI,
    promptJp: '7. 女性がいますが。トイレはどこですか？',
    audioUrl: '/assets/step1/audio/chokai_07.mp3',
    audioScriptJp:
      '男：「すみません、ちょっと教えてください。」\n女：「はい、何でしょうか。」\n男：「この近くにトイレはありますか。動物園の隣にあると聞いたんですが。」\n女：「動物園の隣ですか。あそこは少し遠いですから、歩くと疲れますよ。」\n男：「ああ、そうですか。じゃあ、もっと近いところはありますか。」\n女：「えっと、あのコンビニの隣にもありますよ。」\n男：「あ、コンビニですね。ありがとうございます。」\n女：「あ、待ってください。あのコンビニは今工事中でトイレが使えないんですよ。」\n男：「ええ、困りましたね。」\n女：「一番近いのは、あそこに見える本屋の隣のトイレですよ。」\n男：「お、本当だ。本を売っている店のすぐ横ですね。」\n女：「ええ、ドアが開いていますから、すぐ使えますよ。」\n男：「助かりました。ありがとうございます。」',
    audioScriptId:
      'Pria: "Permisi, apakah di dekat sini ada toilet? Saya dengar ada di sebelah kebun binatang." | Wanita: "Sebelah kebun binatang agak jauh. Ada juga di sebelah minimarket itu — oh tunggu, minimarket itu sedang renovasi jadi toiletnya tidak bisa dipakai. Yang paling dekat dan langsung bisa dipakai adalah toilet di sebelah toko buku (本屋の隣) yang terlihat di sana."',
    maxAudioPlays: 2,
    options: ['コンビニの隣', '動物園の隣', '本屋の隣.'],
    correctIndex: 2,
    explanation:
      'Toilet di sebelah kebun binatang terlalu jauh, dan toilet di sebelah minimarket sedang dalam perbaikan (工事中) sehingga tidak bisa digunakan. Wanita mengarahkan ke toilet terdekat yang buka: 「本屋の隣」 (di sebelah toko buku).',
    wrongReasons: {
      A: '「コンビニの隣」 sedang dalam tahap konstruksi/renovasi sehingga toiletnya tidak dapat digunakan (「今工事中でトイレが使えないんですよ」).',
      B: '「動物園の隣」 lokasinya agak jauh sehingga melelahkan jika berjalan ke sana (「あそこは少し遠いですから」).',
    },
  },
  {
    id: 's1-ch-08',
    stepNumber: 1,
    section: 'CHOKAI',
    points: PTS_CHOKAI,
    promptJp: '8. 外国人向けのサービスですが、そうだんのところはどこでおこなわれますか？',
    audioUrl: '/assets/step1/audio/chokai_08.mp3',
    audioScriptJp:
      '男：「すみません、外国人のための医者の相談会に参加したいんですが。」\n女：「相談会ですね。今日はたくさんの外国の方が来ていますよ。」\n男：「どこでやっていますか。3階の大きい会議室ですか。」\n女：「申し訳ありません。会議室は今日別のイベントで使っているんですよ。」\n男：「そうですか。じゃあ、2階の待合室で行われていますか。」\n女：「いいえ、待合室は患者さんがたくさん座っていますから、そこじゃありません。」\n男：「えっと、じゃあ相談はどこで行われますか。」\n女：「先生との相談は、1階のこのインフォメーションデスクで行っています。」\n男：「え、この案内のカウンターの前ですか。」\n女：「はい、そうです。こちらに椅子がありますから、どうぞ座ってください。」\n男：「わかりました。ありがとうございます。」',
    audioScriptId:
      'Pria: "Permisi, saya ingin ikut konsultasi dokter untuk orang asing. Di mana tempatnya? Ruang rapat besar lantai 3?" | Wanita: "Maaf, ruang rapat hari ini dipakai acara lain." | Pria: "Di ruang tunggu lantai 2?" | Wanita: "Bukan, ruang tunggu penuh pasien. Konsultasi dengan dokter diadakan di meja informasi (インフォメーションデスク) lantai 1 ini."',
    maxAudioPlays: 2,
    options: ['インフォメーションデスク', '会議室', '待合室'],
    correctIndex: 0,
    explanation:
      'Ruang rapat lantai 3 dipakai acara lain dan ruang tunggu lantai 2 penuh pasien. Konsultasi dokter untuk warga asing dilaksanakan di 「1階のこのインフォメーションデスク」 (meja informasi lantai 1).',
    wrongReasons: {
      B: '「会議室」 (ruang rapat lantai 3) sedang digunakan untuk acara lain pada hari tersebut (「別のイベントで使っているんですよ」).',
      C: '「待合室」 (ruang tunggu lantai 2) dipenuhi banyak pasien yang duduk menunggu, bukan tempat konsultasi (「そこじゃありません」).',
    },
  },
  {
    id: 's1-ch-09',
    stepNumber: 1,
    section: 'CHOKAI',
    points: PTS_CHOKAI,
    promptJp: '9. どのようなさいがいがおきているのか？',
    audioUrl: '/assets/step1/audio/chokai_09.mp3',
    audioScriptJp:
      '「町のみなさんにお知らせします。こちらは町の防災センターです。昨日から雨がたくさん降っていますね。川の水が多くなっていますが、今のところ水はあふれていませんから、洪水の危険はありません。また、山の近くの土もまだ安全ですから、地滑りも起きていません。しかし、これから天気がもっと悪くなります。今日の午後からとても強い風が吹く予定です。大きい台風がこの町に近づいているからです。これから木が倒れたり、物が飛んだりするかもしれません。みなさん、今日は絶対に外に出ないで、家の中で安全に過ごしてください。窓やドアをしっかり閉めてください。以上、お知らせでした。」',
    audioScriptId:
      '"Pengumuman untuk warga kota dari Pusat Penanggulangan Bencana. Hujan turun sejak kemarin, air sungai memang naik tetapi belum meluap sehingga tidak ada bahaya banjir (洪水). Tanah dekat gunung juga masih aman sehingga tidak terjadi tanah longsor (地滑り). Namun mulai siang nanti angin sangat kencang akan bertiup karena topan besar (大きい台風) sedang mendekati kota ini. Jangan keluar rumah."',
    maxAudioPlays: 2,
    options: ['', '', ''],
    optionImages: [
      '/assets/step1/ch_09_opt_a_flood.jpg',
      '/assets/step1/ch_09_opt_b_landslide.jpg',
      '/assets/step1/ch_09_opt_c_typhoon.jpg',
    ],
    correctIndex: 2,
    explanation:
      'Pengumuman menegaskan tidak ada bahaya banjir (洪水) maupun tanah longsor (地滑り), melainkan topan besar (大きい台風) dengan angin kencang yang sedang mendekat — sesuai gambar topan pada pilihan C.',
    wrongReasons: {
      A: 'Gambar A menunjukkan banjir (洪水), sedangkan pengumuman menyatakan air sungai tidak meluap dan tidak ada bahaya banjir (「洪水の危険はありません」).',
      B: 'Gambar B menunjukkan tanah longsor (地滑り), sedangkan audio menyatakan kondisi tanah masih aman dan tidak terjadi longsor (「地滑りも起きていません」).',
    },
  },
  {
    id: 's1-ch-10',
    stepNumber: 1,
    section: 'CHOKAI',
    points: PTS_CHOKAI,
    promptJp: '10. 日本の子どもはどうやって学校に通っているのでしょうか',
    audioUrl: '/assets/step1/audio/chokai_10.mp3',
    audioScriptJp:
      '女A：「日本の子どもたちは毎日どうやって学校へ行きますか。」\n女B：「みんな歩いて学校へいきますよ。車やバスに乗らないんです。」\n女A：「え？子どもだけで歩くんですか。危なくないですか。」\n女B：「ええ、少し心配ですね。朝は急いでいる車が多いですから。」\n女A：「そうですね。大きな荷物を運んでいるトラックも走っていますからね。」\n女B：「はい。でも、安全のためのルールがあるんですよ。」\n女A：「どんなルールですか。学校の掃除をする人が道を案内するんですか。」\n女B：「いいえ、毎朝地域の人やお巡りさんが横断歩道に立って、子どもたちが道を渡るのを手伝ってくれるんです。」\n女A：「なるほど。みんなで子どもを守っているんですね。」\n女B：「はい。ですから歩いて通っても安心なんです。」',
    audioScriptId:
      'Wanita A: "Bagaimana anak-anak Jepang pergi ke sekolah setiap hari?" | Wanita B: "Semuanya berjalan kaki ke sekolah (歩いて学校へいきます). Mereka tidak naik mobil atau bus." | Wanita A: "Di jalan juga ada truk pengangkut barang besar ya." | Wanita B: "Ya, tapi setiap pagi warga setempat dan polisi berdiri di zebra cross membantu mereka menyeberang, bukan petugas kebersihan sekolah."',
    maxAudioPlays: 2,
    options: ['', '', ''],
    optionImages: [
      '/assets/step1/ch_10_opt_a_walk_school.jpg',
      '/assets/step1/ch_10_opt_b_truck.jpg',
      '/assets/step1/ch_10_opt_c_clean_table.jpg',
    ],
    correctIndex: 0,
    explanation:
      'Dalam audio disebutkan anak-anak Jepang berangkat ke sekolah dengan berjalan kaki (「みんな歩いて学校へいきますよ」) dan dibantu warga/polisi di zebra cross — ditunjukkan oleh gambar pilihan A.',
    wrongReasons: {
      B: 'Gambar B menampilkan truk besar yang hanya disebut sebagai kendaraan di jalan raya, bukan kendaraan yang dinaiki anak-anak ke sekolah.',
      C: 'Gambar C menampilkan orang membersihkan meja; petugas kebersihan sekolah juga disangkal sebagai pemandu jalan dalam audio.',
    },
  },

  // ==================== 4. DOKKAI (12 SOAL) ====================
  {
    id: 's1-dk-01',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp: '1. 無料でもらえるものは何ですか。',
    imageUrl: '/assets/step1/dk_01_sale_flyer.jpg',
    imageCaption: 'Brosur Promo 「今週の得々市 生活家電大セール」',
    imageQualityMode: 'original_hd',
    options: ['タオル', 'ケタイ', 'ハンカチ'],
    correctIndex: 0,
    explanation:
      'Di bagian kanan atas dan kupon biru pada brosur tertulis jelas: 「無料プレゼント 今治タオル」 ("Hadiah Gratis Handuk Imabari"). Jadi barang gratisnya adalah 「タオル」 (handuk).',
    wrongReasons: {
      B: '「ケタイ」 (ponsel) tidak tercantum sebagai hadiah gratis pada brosur tersebut.',
      C: '「ハンカチ」 (saputangan) tidak disebutkan di brosur; kupon tertulis 「タオル引換券」 (kupon tukar handuk).',
    },
  },
  {
    id: 's1-dk-02',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp: '2. 【問題 2-3】\n何 が 痛いですか',
    imageUrl: '/assets/step1/dk_02_03_influenza.png',
    imageCaption: 'Poster informasi gejala dan pencegahan Influenza',
    imageQualityMode: 'original_hd',
    options: ['からだ', 'あたま', 'のど'],
    correctIndex: 1,
    explanation:
      'Di kotak kiri poster tertulis: 「インフルエンザの症状には、鼻水、ねつ、頭が痛いがあります。」 ("Gejala influenza meliputi pilek, demam, dan sakit kepala"). Jadi bagian yang sakit adalah 「あたま」 (頭 = kepala).',
    wrongReasons: {
      A: '「からだ」 (badan) tidak ditulis sebagai bagian yang sakit pada daftar gejala di poster.',
      C: '「のど」 (tenggorokan) tidak tercantum dalam kalimat gejala di poster ini.',
    },
  },
  {
    id: 's1-dk-03',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp: '3. 【問題 2-3】\n痛みをやわらげるために、なにをのみますか？',
    imageUrl: '/assets/step1/dk_02_03_influenza.png',
    imageCaption: 'Poster informasi gejala dan pencegahan Influenza',
    imageQualityMode: 'original_hd',
    options: ['', '', ''],
    optionImages: [
      '/assets/step1/dk_03_opt_a_tea.jpg',
      '/assets/step1/dk_03_opt_b_coffee.jpg',
      '/assets/step1/dk_03_opt_c_water.jpg',
    ],
    correctIndex: 0,
    explanation:
      'Poster menulis: 「ビタミンCを食べて、お茶を飲んだ方がいいです。」 ("Sebaiknya konsumsi vitamin C dan minum teh / お茶"). Gambar A adalah cangkir teh hijau (お茶).',
    wrongReasons: {
      B: 'Gambar B adalah es kopi dengan krim, tidak disebutkan pada poster influenza.',
      C: 'Gambar C adalah air mineral kemasan, sedangkan poster menyarankan minum 「お茶」 (teh).',
    },
  },
  {
    id: 's1-dk-04',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp: '4. 【問題 4-5】\nジャケット は いくらですか',
    imageUrl: '/assets/step1/dk_04_05_abc_cleaning.png',
    imageCaption: 'Daftar harga dan jam buka ABC Cleaning',
    imageQualityMode: 'original_hd',
    options: ['３５０円', '１８０円', '１２００円'],
    correctIndex: 2,
    explanation:
      'Pada baris kedua daftar harga 「価格」 tertulis: 「スーツ、ジャケット。。1200円」. Maka tarif jaket adalah 1200 yen.',
    wrongReasons: {
      A: '「３５０円」 adalah tarif untuk kemeja (シャツ), bukan jaket.',
      B: '「１８０円」 adalah tarif untuk handuk dan selimut (タオル、もうふ), bukan jaket.',
    },
  },
  {
    id: 's1-dk-05',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp: '5. 【問題 4-5】\n何時までに開いていますか?',
    imageUrl: '/assets/step1/dk_04_05_abc_cleaning.png',
    imageCaption: 'Daftar harga dan jam buka ABC Cleaning',
    imageQualityMode: 'original_hd',
    options: ['7午後', '8午前', '８午後'],
    correctIndex: 0,
    explanation:
      'Di bawah judul 「ABC クリニング」 tertulis: 「午前1時〜午後7時 OPEN」 (buka hingga pukul 7 sore/malam = 午後7時 / 7午後).',
    wrongReasons: {
      B: '「8午前」 (jam 8 pagi) tidak tercantum sebagai jam tutup pada papan.',
      C: '「８午後」 (jam 8 malam) salah karena papan menulis sampai pukul 7 sore (午後7時).',
    },
  },
  {
    id: 's1-dk-06',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp: '6. 昼 は 何 を しましたか?',
    imageUrl: '/assets/step1/dk_06_kyoto_lake.png',
    imageCaption: 'Catatan perjalanan 「きょうと の みずうみ」',
    imageQualityMode: 'original_hd',
    options: ['ちょっとねる', 'みずうみをさんぽする', '山にのぼる'],
    correctIndex: 1,
    explanation:
      'Pada baris ke-3–5 tertulis: 「ちょっと 休んで、昼ご飯の後で、みずうみ を さんぽしました。」 ("Istirahat sebentar, lalu setelah makan siang saya berjalan-jalan di sekitar danau").',
    wrongReasons: {
      A: '「ちょっとねる」 (tidur sebentar) salah; penulis hanya beristirahat sebentar lalu berjalan di danau, dan berencana istirahat lagi sore hari di ryokan.',
      C: '「山にのぼる」 (mendaki gunung) baru akan dilakukan besok (「明日 山に のぼろうと思います」), bukan siang ini.',
    },
  },
  {
    id: 's1-dk-07',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp: '7. 【問題 7-8】\n冷蔵庫のねだんは？',
    imageUrl: '/assets/step1/dk_07_08_appliances_flyer.jpg',
    imageCaption: 'Brosur promo elektronik kulkas, TV, dan AC',
    imageQualityMode: 'original_hd',
    options: ['29.000円', '39.000円', '49.000円'],
    correctIndex: 0,
    explanation:
      'Di sisi kiri brosur pada gambar kulkas 2 pintu IRIS OHYAMA tertera jelas harga besar berwarna merah: 「¥29,000円(税込)」.',
    wrongReasons: {
      B: '「39.000円」 adalah harga untuk televisi layar besar 32 inci (大画面テレビ).',
      C: '「49.000円」 adalah harga untuk AC ruangan (ルームエアコン).',
    },
  },
  {
    id: 's1-dk-08',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp: '8. 【問題 7-8】\nなぜこのきかいをえらんだのか?',
    imageUrl: '/assets/step1/dk_07_08_appliances_flyer.jpg',
    imageCaption: 'Brosur promo elektronik kulkas, TV, dan AC',
    imageQualityMode: 'original_hd',
    options: ['ねだんがたかい', 'きれいなきです', '電気あまりつかわない'],
    correctIndex: 2,
    explanation:
      'Di sebelah kanan kulkas tertulis kotak keterangan keunggulan: 「電気あまりつかわない」 (hemat listrik / tidak banyak memakai listrik) dan 「きれいなきです」 — sesuai kunci paket soal adalah 「電気あまりつかわない」 (C).',
    wrongReasons: {
      A: '「ねだんがたかい」 berarti harganya mahal, padahal judul brosur bertuliskan 超激安・爆安 (super murah).',
      B: '「きれいなきです」 bukan pilihan yang ditetapkan sebagai kunci jawaban utama pada paket soal ini.',
    },
  },
  {
    id: 's1-dk-09',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp: '9. 【問題 9-10】\nもえさんはどこへいきますか?',
    imageUrl: '/assets/step1/dk_09_10_memo.png',
    imageCaption: 'Memo: けんしんさん、私ミドリぎんこうへいって、しんぱいしないで 11午前にかえる — ともえ',
    imageQualityMode: 'original_hd',
    options: ['', '', ''],
    optionImages: [
      '/assets/step1/dk_09_opt_a_bank.jpg',
      '/assets/step1/dk_09_opt_b_cafe.jpg',
      '/assets/step1/dk_09_opt_c_fastfood.jpg',
    ],
    correctIndex: 0,
    explanation:
      'Memo bertuliskan: 「私ミドリぎんこうへいって…」 ("Saya pergi ke Bank Midori / ぎんこう"). Pilihan gambar A menampilkan loket teller bertuliskan "BANK".',
    wrongReasons: {
      B: 'Gambar B menampilkan suasana kafe/kedai kopi, bukan bank (ぎんこう).',
      C: 'Gambar C menampilkan konter restoran cepat saji, tidak sesuai isi memo.',
    },
  },
  {
    id: 's1-dk-10',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp: '10. 【問題 9-10】\nともえさんはなん時に帰りますか?',
    imageUrl: '/assets/step1/dk_09_10_memo.png',
    imageCaption: 'Memo dari Tomoe kepada Kenshin',
    imageQualityMode: 'original_hd',
    options: ['11午前', '11午後', '11時'],
    correctIndex: 0,
    explanation:
      'Di akhir kalimat memo tertulis jelas: 「11午前にかえる」 ("Pulang pada pukul 11 pagi / 11午前").',
    wrongReasons: {
      B: '「11午後」 berarti pukul 11 malam, berbeda dengan tulisan 「11午前」 di memo.',
      C: '「11時」 tidak menyebutkan keterangan pagi (午前) sebagaimana tertera jelas di memo.',
    },
  },
  {
    id: 's1-dk-11',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp:
      '11. 【問題 11-12】\n先週、友達と キャンプに 行きました。 着いてから、まず キャンプの 場所を 見ました。残念ですが、場所が とても せまかったです。 でも、キャンプ場には シャワーが あったので、そこで 体を 洗いました。 夜は、みんなで カレーを 作って 食べました。 とても 楽しかったです。\n\nキャンプ中にどんな経験をしましたか？',
    options: [
      'キャンプ場所がひろかったです',
      'キャンプ場所がせまかったです',
      'キャンプ場所がたのしかったです',
    ],
    correctIndex: 1,
    explanation:
      'Kalimat ketiga teks menyatakan: 「残念ですが、場所が とても せまかったです。」 ("Sayangnya, tempatnya sangat sempit").',
    wrongReasons: {
      A: '「ひろかったです」 berarti luas, berlawanan dengan kata 「せまかったです」 (sempit) di teks.',
      C: 'Teks menulis malamnya membuat kari dan terasa menyenangkan, sedangkan deskripsi langsung tentang kondisi lokasi kemahnya adalah sempit (せまかったです).',
    },
  },
  {
    id: 's1-dk-12',
    stepNumber: 1,
    section: 'DOKKAI',
    points: PTS_DOKKAI,
    promptJp:
      '12. 【問題 11-12】\n先週、友達と キャンプに 行きました。 着いてから、まず キャンプの 場所を 見ました。残念ですが、場所が とても せまかったです。 でも、キャンプ場には シャワーが あったので、そこで 体を 洗いました。 夜は、みんなで カレーを 作って 食べました。 とても 楽しかったです。\n\nキャンピグでできることはなんですか?',
    options: ['シャワーを勉強する', 'シャワーを食べる', 'シャワーを浴びる'],
    correctIndex: 2,
    explanation:
      'Di teks tertulis: 「キャンプ場には シャワーが あったので、そこで 体を 洗いました。」 ("Di tempat kemah ada shower, jadi bisa mencuci badan / mandi di sana"). Ungkapan mandi dengan shower adalah 「シャワーを浴びる」 (あびる).',
    wrongReasons: {
      A: '「シャワーを勉強する」 (belajar shower) tidak masuk akal secara tata bahasa maupun isi teks.',
      B: '「シャワーを食べる」 (makan shower) tidak masuk akal secara tata bahasa maupun isi teks.',
    },
  },
];
