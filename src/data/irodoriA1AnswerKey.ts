/**
 * Kunci Jawaban Resmi Irodori 入門 (A1) — `入門 解答` (The Japan Foundation, Jakarta)
 * Disinkronkan 100% per bab & per bagian untuk `教室のことば` serta `第1課` s/d `第18課`.
 */

export type AnswerLetter = 'a' | 'b' | 'c' | 'd';

export const LETTER_TO_INDEX: Record<AnswerLetter, number> = {
  a: 0,
  b: 1,
  c: 2,
  d: 3,
};

export interface ChapterAnswerKey {
  chapter: number; // 0 = 教室のことば, 1..18 = 第1課..第18課
  sections: Record<number, AnswerLetter[][]>;
}

function single(letters: string): AnswerLetter[][] {
  return letters
    .replace(/[^abcd]/gi, '')
    .toLowerCase()
    .split('')
    .map((ch) => [ch as AnswerLetter]);
}

export const IRODORI_A1_ANSWER_KEYS: Record<number, ChapterAnswerKey> = {
  0: {
    // 教室のことば
    chapter: 0,
    sections: {
      1: single('bca'),
      2: [['a'], ['b'], ['a', 'c']],
    },
  },
  1: {
    // 第1課
    chapter: 1,
    sections: {
      1: single('accbcacdbb'),
      2: single('bcbcdadcca'),
      3: single('acab'),
    },
  },
  2: {
    // 第2課
    chapter: 2,
    sections: {
      1: single('ccabbdcbdabcdac'),
      2: single('ab ad ac bbc'.replace(/ /g, '').replace('abadacbbc', 'abadacbbc')),
    },
  },
  3: {
    // 第3課
    chapter: 3,
    sections: {
      1: single('cbcabadda'),
      2: single('caddb'),
      3: single('cbcb'),
      4: single('ddc'),
    },
  },
  4: {
    // 第4課
    chapter: 4,
    sections: {
      1: single('dacbcadbbababdbdcabc'),
      2: single('caacd'),
      3: single('acbba'),
    },
  },
  5: {
    // 第5課
    chapter: 5,
    sections: {
      1: single('dcbcabaccbbbcbdabca b'),
      2: single('bcaccbab'),
      3: single('accbb'),
    },
  },
  6: {
    // 第6課
    chapter: 6,
    sections: {
      1: single('dacbdbadcd'),
      2: single('cbaab'),
      3: single('abacc'),
      4: single('bc'),
    },
  },
  7: {
    // 第7課
    chapter: 7,
    sections: {
      1: single('acd bdadcba cbbab cbcd a'),
      2: single('acbbca'),
      3: single('cbcaabab'),
      4: single('bda'),
    },
  },
  8: {
    // 第8課
    chapter: 8,
    sections: {
      1: single('cbaad bcd'),
      2: single('acbba'),
      3: single('acbc bc'),
      4: single('acb'),
    },
  },
  9: {
    // 第9課
    chapter: 9,
    sections: {
      1: single('bcddcabbbcdccba'),
      2: single('acbbc'),
      3: single('acbcdbcb'),
      4: single('ccb'),
    },
  },
  10: {
    // 第10課
    chapter: 10,
    sections: {
      1: single('dabc babdd bdacc acada b'),
      2: single('aacbcabb'),
      3: single('cbcabacbca'),
      4: single('cb'),
    },
  },
  11: {
    // 第11課
    chapter: 11,
    sections: {
      1: single('abddbacbcbbbbdaddadb'),
      2: single('cbacba'),
      3: single('baacbcab'),
      4: single('c'),
    },
  },
  12: {
    // 第12課
    chapter: 12,
    sections: {
      1: single('cdccb abadc abccb'),
      2: single('acbaac'),
      3: single('bcabbbc'),
      4: single('bc'),
    },
  },
  13: {
    // 第13課
    chapter: 13,
    sections: {
      1: single('cadcd aabcb acbac dbd'),
      2: single('babaccab'),
      3: single('abbcacac ab'),
      4: single('ca'),
    },
  },
  14: {
    // 第14課
    chapter: 14,
    sections: {
      1: single('bdccb ddcab adcad accab'),
      2: single('caabbcb'),
      3: single('bcadbbc'),
      4: single('ab'),
    },
  },
  15: {
    // 第15課
    chapter: 15,
    sections: {
      1: single('adcbacbdbd bcacabbbad cadab'),
      2: single('cabac'),
      3: single('dabcdbca'),
      4: single('ab'),
    },
  },
  16: {
    // 第16課
    chapter: 16,
    sections: {
      1: single('dacdb acdab cdc bd baccd'),
      2: single('bbcbca'),
      3: single('acdc bccb'),
      4: single('bbba'),
    },
  },
  17: {
    // 第17課
    chapter: 17,
    sections: {
      1: single('dcbac cdbba bdbab aadab'),
      2: single('bacbcc'),
      3: single('cdacab'),
      4: single('ab'),
    },
  },
  18: {
    // 第18課
    chapter: 18,
    sections: {
      1: single('dbcad bccac db'),
      2: single('cbaba'),
      3: single('bdacd ccb'),
    },
  },
};

export function getExpectedAnswerLetters(
  chapter: number,
  sectionNum: number,
  indexInSection: number,
): AnswerLetter[] {
  const key = IRODORI_A1_ANSWER_KEYS[chapter]?.sections[sectionNum]?.[indexInSection];
  return key && key.length > 0 ? key : ['a'];
}

export function getExpectedAnswerIndices(
  chapter: number,
  sectionNum: number,
  indexInSection: number,
): number[] {
  return getExpectedAnswerLetters(chapter, sectionNum, indexInSection).map(
    (l) => LETTER_TO_INDEX[l],
  );
}
