export interface ManufactureQuestionImage {
  required: boolean;
  src?: string;
}

export interface ManufactureQuestion {
  id: string;
  number: number;
  type: 'boolean' | 'multiple_choice';
  question_jp: string;
  furigana?: string;
  options: string[];
  answer: number | string;
  translation_id: string;
  explanation_id: string;
  image: ManufactureQuestionImage;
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
