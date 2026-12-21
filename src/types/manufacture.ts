export interface ManufactureQuestionImage {
  required: boolean;
  src?: string;
}

export interface ManufactureOptionObject {
  key: string;
  label: string;
}

export type ManufactureOption = string | ManufactureOptionObject;

export interface ManufactureQuestion {
  id: string;
  number: number;
  type: 'boolean' | 'multiple_choice';
  question_jp: string;
  furigana?: string;
  options: ManufactureOption[];
  answer: number | string;
  translation_id: string;
  explanation_id: string;
  image: ManufactureQuestionImage;
}

export interface ManufactureChapterFile {
  chapter: number;
  title: string;
  category?: string;
  total_questions?: number;
  questions: ManufactureQuestion[];
}

export type ManufactureSectionCategory = 'teori' | 'praktik' | 'kotoba';

export interface ManufactureChapterMeta {
  bab: number;
  slug: string;
  section: ManufactureSectionCategory;
  title: string;
  subtitle: string;
  questionCount: number;
  questionTypeLabel: 'Benar/Salah' | 'Pilihan Ganda';
  hasImages?: boolean;
  accentBg: string;
  accentBorder: string;
  accentText: string;
}

export interface ManufactureChapterProgress {
  bab: number;
  bestScore: number;
  totalQuestions: number;
  lastAttemptAt: string;
}

export interface ManufactureKotobaRawQuestion {
  id: string;
  number?: number;
  number_label?: string;
  kotoba: string;
  options: string[];
}

export interface ManufactureKotobaSet {
  set: number;
  label: string;
  breakdown: Record<string, number>;
  questions: ManufactureKotobaRawQuestion[];
}

export interface ManufactureKotobaGroupFile {
  groupId: string;
  chapters: number[];
  titleJp: string;
  totalSets: number;
  questionsPerSet?: number;
  questionsPerSetBreakdown?: number[];
  totalQuestions: number;
  sets: ManufactureKotobaSet[];
  answerKey: Record<string, number[]>;
}

export interface ManufactureKotobaGroupMeta {
  groupId: string;
  chaptersLabel: string;
  titleId: string;
  titleJp: string;
  totalSets: number;
  questionsPerSet: number | string;
  totalQuestions: number;
  accentBg: string;
  accentBorder: string;
  accentText: string;
}

export interface ManufactureKotobaSetProgress {
  setKey: string;
  groupId: string;
  setNumber: number;
  bestScore: number;
  totalQuestions: number;
  lastAttemptAt: string;
}
