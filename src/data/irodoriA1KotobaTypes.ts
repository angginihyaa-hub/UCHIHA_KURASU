export interface IrodoriKotobaEntry {
  id: string;
  section: string;
  jp: string;
  romaji: string;
  accent: string;
  meaningId: string;
}

export interface IrodoriKotobaChapter {
  chapter: number; // 1..18
  labelJp: string; // 第1課..第18課
  titleJp: string;
  titleId: string;
  items: IrodoriKotobaEntry[];
}
