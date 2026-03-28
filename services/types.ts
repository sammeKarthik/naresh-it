
export enum InterviewStatus {
  IDLE = 'IDLE',
  PREPARING = 'PREPARING',
  ACTIVE = 'ACTIVE',
  FINISHED = 'FINISHED'
}

export interface TranscriptionEntry {
  role: 'user' | 'interviewer';
  text: string;
  timestamp: number;
  score?: number;
}

export type QuestionType = 'conceptional' | 'in depth' | 'scenario' | 'probleamsolving' | 'behiavioral';

export interface InterviewConfig {
  topic: string;
  durationMinutes: number;
  subTopics: string[];
  questionType: QuestionType;
}

export interface InterviewFeedback {
  overallScore: number;
  technicalProficiency: number;
  communication: number;
  strengths: string[];
  weaknesses: string[];
  missingImports: string[];
  detailedEvaluation: string;
}
