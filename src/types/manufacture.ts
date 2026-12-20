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

export interface ManufactureChapterMeta {
  bab: number;
  slug: string;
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
