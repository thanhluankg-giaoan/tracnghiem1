
export enum Role {
  Teacher = 'teacher',
  Student = 'student',
}

export interface User {
  id: string;
  name: string;
  role: Role;
}

export interface AnswerOption {
  id: string;
  text: string;
}

export interface MatchingItem {
  id: string;
  text: string;
}

export enum QuestionType {
  MultipleChoice = 'multiple-choice',
  Matching = 'matching',
  FillInTheBlank = 'fill-in-the-blank',
}

interface BaseQuestion {
  id: string;
  text: string;
}

export interface MultipleChoiceQuestion extends BaseQuestion {
  type: QuestionType.MultipleChoice;
  options: AnswerOption[];
  correctAnswerId: string;
}

export interface MatchingQuestion extends BaseQuestion {
  type: QuestionType.Matching;
  prompts: MatchingItem[]; // Column A
  matches: MatchingItem[]; // Column B
  correctPairs: Record<string, string>; // { promptId: matchId }
}

export interface FillInTheBlankQuestion extends BaseQuestion {
  type: QuestionType.FillInTheBlank;
  questionParts: string[]; // e.g., ["Paris is the capital of ", "."]
  correctAnswers: string[]; // e.g., ["France"]
}


export type Question = MultipleChoiceQuestion | MatchingQuestion | FillInTheBlankQuestion;

export interface Quiz {
  id: string;
  title: string;
  questions: Question[];
  timeLimit: number; // in seconds
  createdBy: string;
  code: string;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  studentId: string;
  answers: Map<string, string | Record<string, string> | string[]>; // Map<questionId, answer>
  score: number;
  timeTaken: number; // in seconds
}

export interface Student {
    id: string;
    name: string;
    classId: string;
}

export interface Class {
    id: string;
    name: string;
    teacherId: string;
}