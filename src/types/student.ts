export type TargetLevel = "SD" | "SMP" | "SMA" | "UMUM";

export type SessionStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "FINALIZED" | "RESET";

export type PlacementLevelName =
  | "New Star"
  | "novice"
  | "elementary"
  | "talented"
  | "super"
  | "intersection"
  | "Beginners"
  | "interchange"
  | "competent"
  | "Rookie"
  | "Movers"
  | "Flyers"
  | "Grammar"
  | "Speaking"
  | "Academic Speaking (Advance)"
  | "Basic Speaking"
  | "Academic Speaking (ESP)";

/** @deprecated Prefer PlacementLevelName; names are specific to target level. */
export type FinalLevel = PlacementLevelName;

export interface QuestionOption {
  id: string;
  optionText: string;
  isCorrect?: boolean;
}

export interface ApiOption {
  id: string;
  optionText: string;
  isCorrect: boolean;
}

export interface ApiQuestion {
  id: string;
  questionText: string;
  targetLevel: TargetLevel;
  options: ApiOption[];
  correctOptionId: string;
  imageUrl?: string | null;
}

export interface QuestionItem {
  id: string;
  questionText: string;
  targetLevel: TargetLevel;
  options: QuestionOption[];
  correctOptionId?: string;
  displayOrder?: number;
  imageUrl?: string | null;
}

export interface StudentSession {
  sessionId: string;
  studentId: string;
  fullName: string;
  phone: string;
  targetLevel: TargetLevel;
  status: SessionStatus;
  currentQuestionIndex: number;
  totalQuestions: number;
  answers: Record<string, string>; // questionId -> optionId
  elapsedSeconds: number;
  deviceToken: string;
  startedAt: string;
  expiresAt?: string;
  serverTimeOffsetMs?: number;
  completedAt?: string;
  finalLevel?: FinalLevel;
  notes?: string;
  scorePercentage?: number;
  questions?: QuestionItem[];
}
