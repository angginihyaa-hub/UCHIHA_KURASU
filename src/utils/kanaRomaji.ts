import { splitJapaneseWithFurigana } from './bunpouReading';

const DIGRAPH_MAP: Record<string, string> = {
  きゃ: 'kya',
  きゅ: 'kyu',
  きょ: 'kyo',
  しゃ: 'sha',
  しゅ: 'shu',
  しょ: 'sho',
  ちゃ: 'cha',
  ちゅ: 'chu',
  ちょ: 'cho',
  にゃ: 'nya',
  にゅ: 'nyu',
  にょ: 'nyo',
  ひゃ: 'hya',
  ひゅ: 'hyu',
  ひょ: 'hyo',
  みゃ: 'mya',
  みゅ: 'myu',
  みょ: 'myo',
  りゃ: 'rya',
  りゅ: 'ryu',
  りょ: 'ryo',
  ぎゃ: 'gya',
  ぎゅ: 'gyu',
  ぎょ: 'gyo',
  じゃ: 'ja',
  じゅ: 'ju',
  じょ: 'jo',
  びゃ: 'bya',
  びゅ: 'byu',
  びょ: 'byo',
  ぴゃ: 'pya',
  ぴゅ: 'pyu',
  ぴょ: 'pyo',
  ふぁ: 'fa',
  ふぃ: 'fi',
  ふぇ: 'fe',
  ふぉ: 'fo',
  てぃ: 'ti',
  でぃ: 'di',
  しぇ: 'she',
  ちぇ: 'che',
  じぇ: 'je',
};

const MONOGRAPH_MAP: Record<string, string> = {
  あ: 'a',
  い: 'i',
  う: 'u',
  え: 'e',
  お: 'o',
  か: 'ka',
  き: 'ki',
  く: 'ku',
  け: 'ke',
  こ: 'ko',
  さ: 'sa',
  し: 'shi',
  す: 'su',
  せ: 'se',
  そ: 'so',
  た: 'ta',
  ち: 'chi',
  つ: 'tsu',
  て: 'te',
  と: 'to',
  な: 'na',
  に: 'ni',
  ぬ: 'nu',
  ね: 'ne',
  の: 'no',
  は: 'ha',
  ひ: 'hi',
  ふ: 'fu',
  へ: 'he',
  ほ: 'ho',
  ま: 'ma',
  み: 'mi',
  む: 'mu',
  め: 'me',
  も: 'mo',
  や: 'ya',
  ゆ: 'yu',
  よ: 'yo',
  ら: 'ra',
  り: 'ri',
  る: 'ru',
  れ: 're',
  ろ: 'ro',
  わ: 'wa',
  を: 'o',
  ん: 'n',
  が: 'ga',
  ぎ: 'gi',
  ぐ: 'gu',
  げ: 'ge',
  ご: 'go',
  ざ: 'za',
  じ: 'ji',
  ず: 'zu',
  ぜ: 'ze',
  ぞ: 'zo',
  だ: 'da',
  ぢ: 'ji',
  づ: 'zu',
  で: 'de',
  ど: 'do',
  ば: 'ba',
  び: 'bi',
  ぶ: 'bu',
  べ: 'be',
  ぼ: 'bo',
  ぱ: 'pa',
  ぴ: 'pi',
  ぷ: 'pu',
  ぺ: 'pe',
  ぽ: 'po',
  ゔ: 'vu',
  ぁ: 'a',
  ぃ: 'i',
  ぅ: 'u',
  ぇ: 'e',
  ぉ: 'o',
};

const PUNCTUATION_MAP: Record<string, string> = {
  '。': '. ',
  '、': ', ',
  '！': '! ',
  '？': '? ',
  '「': '"',
  '」': '"',
  '『': '"',
  '』': '"',
  '・': ' / ',
  '〜': '~',
  '～': '~',
  '　': ' ',
  '：': ': ',
  '（': ' (',
  '）': ') ',
  '／': ' / ',
  '｜': ' | ',
};

export function katakanaToHiragana(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else {
      out += input[i];
    }
  }
  return out;
}

export function containsKanji(input: string): boolean {
  return /[\u4E00-\u9FFF\u3400-\u4DBF]/.test(input);
}

/**
 * Mengubah kalimat Jepang menjadi bacaan kana/furigana menggunakan aturan
 * `splitJapaneseWithFurigana` tanpa memodifikasi teks asli.
 */
export function deriveFuriganaFromJapanese(jpText: string): string {
  const trimmed = jpText.trim();
  if (!trimmed) return '';
  const segments = splitJapaneseWithFurigana(trimmed);
  return segments.map((seg) => seg.rt ?? seg.text).join('');
}

/**
 * Mengonversi teks kana (atau hasil `deriveFuriganaFromJapanese`) ke romaji Hepburn.
 */
export function kanaToRomaji(input: string): string {
  const hira = katakanaToHiragana(input.trim());
  if (!hira) return '';

  let out = '';
  let i = 0;

  while (i < hira.length) {
    const ch = hira[i];
    const next = hira[i + 1] || '';
    const pair = ch + next;

    if (PUNCTUATION_MAP[ch] !== undefined) {
      out += PUNCTUATION_MAP[ch];
      i += 1;
      continue;
    }

    // Sokuon (っ) doubles next consonant
    if (ch === 'っ') {
      const nextPair = hira.slice(i + 1, i + 3);
      const nextRomaji = DIGRAPH_MAP[nextPair] ?? MONOGRAPH_MAP[next] ?? '';
      if (nextRomaji) {
        out += nextRomaji.startsWith('ch') ? 't' : nextRomaji[0];
      }
      i += 1;
      continue;
    }

    // Long vowel mark (ー) repeats preceding vowel
    if (ch === 'ー') {
      const lastChar = out[out.length - 1];
      if (lastChar && 'aeiou'.includes(lastChar)) {
        out += lastChar;
      }
      i += 1;
      continue;
    }

    if (DIGRAPH_MAP[pair]) {
      out += DIGRAPH_MAP[pair];
      i += 2;
      continue;
    }

    if (MONOGRAPH_MAP[ch]) {
      // Syllabic ん before vowel / y -> n'
      if (ch === 'ん' && ('あいうえおやゆよ'.includes(next))) {
        out += "n'";
      } else {
        out += MONOGRAPH_MAP[ch];
      }
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out.replace(/\s+/g, ' ').trim();
}

export function deriveRomajiFromJapanese(jpText: string, explicitFurigana?: string): string {
  const reading = explicitFurigana?.trim() || deriveFuriganaFromJapanese(jpText);
  return kanaToRomaji(reading);
}
