export type TryOutQuestionSection = 'teori' | 'praktik';

export type TryOutQuestionType = 'boolean' | 'multiple_choice';

export interface TryOutOption {
  key: string;
  label: string;
  furigana?: string;
}

export interface TryOutQuestionImage {
  required: boolean;
  src?: string;
  caption?: string;
}

export interface TryOutQuestion {
  id: string;
  number: number;
  section: TryOutQuestionSection;
  type: TryOutQuestionType;
  question_jp: string;
  furigana?: string;
  options: TryOutOption[];
  answer: string;
  translation_id: string;
  explanation_id: string;
  image?: TryOutQuestionImage;
}

export interface TryOutSet {
  setNumber: number;
  id: string;
  title: string;
  subtitle?: string;
  sourceLabel?: string;
  teoriCount: number;
  praktikCount: number;
  totalQuestions: number;
  questions: TryOutQuestion[];
}

export interface TryOutAttemptResult {
  setNumber: number;
  teoriScore: number;
  praktikScore: number;
  totalScore: number;
  teoriTotal: number;
  praktikTotal: number;
  totalQuestions: number;
  answers: Record<string, string>;
  completedAt: string;
}

export interface TryOutDraftState {
  setNumber: number;
  currentIndex: number;
  answers: Record<string, string>;
  flaggedIds: string[];
  questionOrder?: string[];
  optionOrderById?: Record<string, string[]>;
  updatedAt: string;
}
