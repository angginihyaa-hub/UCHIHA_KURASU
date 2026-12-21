import type {
  IrodoriKotobaChapter,
  IrodoriKotobaEntry,
} from './irodoriA1KotobaTypes';
import { IRODORI_A1_KOTOBA_PART1 } from './irodoriA1KotobaPart1';
import { IRODORI_A1_KOTOBA_PART2 } from './irodoriA1KotobaPart2';
import { IRODORI_A1_KOTOBA_PART3 } from './irodoriA1KotobaPart3';

export type { IrodoriKotobaEntry, IrodoriKotobaChapter };

export const IRODORI_A1_KOTOBA_CHAPTERS: IrodoriKotobaChapter[] = [
  ...IRODORI_A1_KOTOBA_PART1,
  ...IRODORI_A1_KOTOBA_PART2,
  ...IRODORI_A1_KOTOBA_PART3,
];

export const IRODORI_A1_KOTOBA_MASTERED_KEY =
  'to_uchiha_irodori_a1_kotoba_mastered_v1';

export function getKotobaChapter(
  chapter: number,
): IrodoriKotobaChapter | undefined {
  return IRODORI_A1_KOTOBA_CHAPTERS.find((c) => c.chapter === chapter);
}

export function loadMasteredKotobaIds(): string[] {
  try {
    const raw = window.localStorage.getItem(IRODORI_A1_KOTOBA_MASTERED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export function toggleMasteredKotobaId(
  id: string,
  forceValue?: boolean,
): string[] {
  const current = new Set(loadMasteredKotobaIds());
  const nextVal = forceValue !== undefined ? forceValue : !current.has(id);
  if (nextVal) {
    current.add(id);
  } else {
    current.delete(id);
  }
  const next = Array.from(current);
  try {
    window.localStorage.setItem(
      IRODORI_A1_KOTOBA_MASTERED_KEY,
      JSON.stringify(next),
    );
  } catch {
    // ignore storage errors
  }
  return next;
}
