export type QuestionResult = {
  questionId: string;
  questionNumber: number;
  text: string;
  alternatives: Array<{
    id: string;
    text: string;
    isCorrect: boolean;
  }>;
  selectedAlternativeId: string | null;
  isCorrect: boolean | null;
};