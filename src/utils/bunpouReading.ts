export interface RubySegment {
  text: string;
  rt?: string;
}

/**
 * Romaji readings for all 64 JFT-Basic A2 bunpou patterns (keyed by original pattern number 1..64).
 */
export const PATTERN_ROMAJI: Record<number, string> = {
  1: 'KK (-ta) + bakari desu',
  2: '~ to iu imi desu',
  3: 'Kalimat 1 (-te), Kalimat 2',
  4: 'KK (-te) + imashita',
  5: 'KK / KS-i + kara | KB / KS-na + dakara',
  6: 'KK / KS-i + kedo | KB / KS-na + dakedo',
  7: '~te iru hito',
  8: 'KK / KS-i + yo | KB / KS-na + da yo',
  9: 'KK / KS-i + shi | KB / KS-na + da shi',
  10: 'KK / KS-i + node | KB / KS-na + na node',
  11: 'KK (Kamus) / KS-i + no wa | KS-na + na no wa',
  12: 'KK (-te), Kegiatan 2 | KK (-naide), Kegiatan 2',
  13: 'KB + nara',
  14: '~cha dame desu | ~ja dame desu',
  15: 'KK (-te) + kara, Kegiatan 2',
  16: 'Kanoukei (Bentuk Potensial: ~reru / ~eru)',
  17: '~tte kikimashita | ~tte iimashita',
  18: 'KK (-ta) + ra ii desu ka',
  19: 'KK (-ta) + hou ga ii desu',
  20: 'KK (Kamus) + tsumori desu',
  21: 'KK Potensial (-te / -nakute), Kalimat 2',
  22: 'KK Potensial + shi, KK Potensial + shi',
  23: 'KK / KS / KB + toki',
  24: 'KK (-ta) + ra (~tara)',
  25: 'Ukemi (Bentuk Pasif: ~rareru / ~areru)',
  26: 'KK (-te) + imasu | KB + chuu',
  27: 'Mou + KK (-mashita / -ta)',
  28: 'Mada + KK (-te imasen)',
  29: 'Mada + KK (-te imasu)',
  30: 'KK / KS-i + n desu | KB / KS-na + nan desu',
  31: 'KB + shika + KK Negatif (~masen / ~nai)',
  32: 'KB / KK + dake',
  33: 'KK (-ta) + ri shite',
  34: '~nakucha naranai',
  35: 'KK (-masu) + nagara',
  36: 'KB + ni yotte',
  37: 'Joukenkei (~ba) + ii desu ka',
  38: '~nakucha',
  39: '~nakya',
  40: 'KK (Kamus / -nai) + you ni, Kalimat 2',
  41: '~no? / ~na no?',
  42: 'KK (-te) + mite mo ii desu ka',
  43: 'KK (-masu) / KS-i / KS-na + sugimasu',
  44: '~kamo shiremasen | ~kamo shirenai (~kamo)',
  45: 'KK (Kamus) + made',
  46: 'KK (-masu) + yasui | KK (-masu) + nikui',
  47: 'KB + ga + KK (-te) + arimasu',
  48: 'KB 1 + dake ja nakute, KB 2 + mo',
  49: 'Kata Tanya + KK (-te) + mo',
  50: 'KS-i -> ku | KS-na -> ni + Kata Kerja',
  51: 'KB + no tame ni',
  52: 'KK (Kamus) + tame ni',
  53: 'KK (-ta / -nai) + mama',
  54: 'KK (Kamus) + no ni',
  55: 'Meireikei (Perintah) & Kinshikei (KK Kamus + na)',
  56: 'KK (Kamus / -nai) + you ni shite kudasai',
  57: 'KK Potensial / ~tai + naku narimasu',
  58: 'KK (-te) + mo',
  59: '~ka dou ka',
  60: 'KK Potensial + you ni narimashita',
  61: 'Ikoukei (Ajakan) + to omoimasu / to omotte imasu',
  62: 'KK (-te) + agemasu',
  63: 'KK (-te) + moraimasu',
  64: 'KK (-te) + kuremashita',
};

/**
 * Longest-first JLPT N5 kanji -> hiragana reading rules for rendering <ruby>/<rt>
 * without modifying the original Japanese strings.
 */
const FURIGANA_TOKENS: Array<{ match: string; rubyBase: string; rt: string; suffix?: string }> = [
  // Multi-kanji compounds & context-specific verb stems first
  { match: '日本語', rubyBase: '日本語', rt: 'にほんご' },
  { match: '電話中', rubyBase: '電話中', rt: 'でんわちゅう' },
  { match: '先月', rubyBase: '先月', rt: 'せんげつ' },
  { match: '日本', rubyBase: '日本', rt: 'にほん' },
  { match: '八時', rubyBase: '八時', rt: 'はちじ' },
  { match: '六時', rubyBase: '六時', rt: 'ろくじ' },
  { match: '毎日', rubyBase: '毎日', rt: 'まいにち' },
  { match: '先生', rubyBase: '先生', rt: 'せんせい' },
  { match: '名前', rubyBase: '名前', rt: 'なまえ' },
  { match: '会社', rubyBase: '会社', rt: 'かいしゃ' },
  { match: '学校', rubyBase: '学校', rt: 'がっこう' },
  { match: '電話', rubyBase: '電話', rt: 'でんわ' },
  { match: '時間', rubyBase: '時間', rt: 'じかん' },
  { match: '来年', rubyBase: '来年', rt: 'らいねん' },
  { match: '来週', rubyBase: '来週', rt: 'らいしゅう' },
  { match: '百円', rubyBase: '百円', rt: 'ひゃくえん' },
  { match: '電車', rubyBase: '電車', rt: 'でんしゃ' },
  // Context-dependent single-kanji stems
  { match: '入り', rubyBase: '入', rt: 'はい', suffix: 'り' },
  { match: '入れ', rubyBase: '入', rt: 'い', suffix: 'れ' },
  { match: '来た', rubyBase: '来', rt: 'き', suffix: 'た' },
  { match: '来い', rubyBase: '来', rt: 'こ', suffix: 'い' },
  { match: '来られ', rubyBase: '来', rt: 'こ', suffix: 'られ' },
  { match: '来る', rubyBase: '来', rt: 'く', suffix: 'る' },
  // Standard N5 single kanji in the 121 example sentences
  { match: '今', rubyBase: '今', rt: 'いま' },
  { match: '食', rubyBase: '食', rt: 'た' },
  { match: '雨', rubyBase: '雨', rt: 'あめ' },
  { match: '本', rubyBase: '本', rt: 'ほん' },
  { match: '読', rubyBase: '読', rt: 'よ' },
  { match: '見', rubyBase: '見', rt: 'み' },
  { match: '子', rubyBase: '子', rt: 'こ' },
  { match: '時', rubyBase: '時', rt: 'とき' },
  { match: '人', rubyBase: '人', rt: 'ひと' },
  { match: '書', rubyBase: '書', rt: 'か' },
  { match: '上', rubyBase: '上', rt: 'うえ' },
  { match: '休', rubyBase: '休', rt: 'やす' },
  { match: '店', rubyBase: '店', rt: 'みせ' },
  { match: '安', rubyBase: '安', rt: 'やす' },
  { match: '行', rubyBase: '行', rt: 'い' },
  { match: '出', rubyBase: '出', rt: 'で' },
  { match: '聞', rubyBase: '聞', rt: 'き' },
  { match: '話', rubyBase: '話', rt: 'はな' },
  { match: '飲', rubyBase: '飲', rt: 'の' },
  { match: '高', rubyBase: '高', rt: 'たか' },
  { match: '金', rubyBase: '金', rt: 'かね' },
  { match: '買', rubyBase: '買', rt: 'か' },
  { match: '多', rubyBase: '多', rt: 'おお' },
  { match: '車', rubyBase: '車', rt: 'くるま' },
  { match: '駅', rubyBase: '駅', rt: 'えき' },
  { match: '川', rubyBase: '川', rt: 'かわ' },
  { match: '友', rubyBase: '友', rt: 'とも' },
  { match: '言', rubyBase: '言', rt: 'い' },
  { match: '国', rubyBase: '国', rt: 'くに' },
  { match: '大', rubyBase: '大', rt: 'おお' },
];

export function splitJapaneseWithFurigana(text: string): RubySegment[] {
  const segments: RubySegment[] = [];
  let i = 0;
  let plainBuf = '';

  const flushPlain = () => {
    if (plainBuf) {
      segments.push({ text: plainBuf });
      plainBuf = '';
    }
  };

  while (i < text.length) {
    let matchedRule: (typeof FURIGANA_TOKENS)[number] | null = null;
    for (const rule of FURIGANA_TOKENS) {
      if (text.startsWith(rule.match, i)) {
        matchedRule = rule;
        break;
      }
    }

    if (matchedRule) {
      flushPlain();
      segments.push({ text: matchedRule.rubyBase, rt: matchedRule.rt });
      if (matchedRule.suffix) {
        segments.push({ text: matchedRule.suffix });
      }
      i += matchedRule.match.length;
    } else {
      plainBuf += text[i];
      i += 1;
    }
  }

  flushPlain();
  return segments;
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopJapaneseSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech errors
  }
}

export function speakJapaneseSentence(text: string, onEnd?: () => void): boolean {
  if (!isSpeechSupported()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[「」『』]/g, ' '));
    utterance.lang = 'ja-JP';
    utterance.rate = 0.92;
    const voices = window.speechSynthesis.getVoices();
    const jaVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
    if (jaVoice) utterance.voice = jaVoice;
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}
