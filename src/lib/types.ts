// ─── Opening Types ───────────────────────────────────────────────

export interface OpeningIndexEntry {
  eco: string;
  name: string;
  family: string;
  pgn: string; // representative move prefix e.g. "1. e4 e5 2. Nf3 Nc6"
  fen: string; // position after those moves
}

export interface OpeningFamily {
  id: string;
  name: string;
  ecoRange: string; // e.g. "B10-B19"
  description: string;
}

export interface OpeningLineNode {
  id: string;
  fen: string;
  moveSan: string; // the move that led here
  moveNumber: number;
  sideToMove: "w" | "b"; // who moves NEXT
  parentId: string | null;
  childIds: string[];
  eco: string;
  openingName: string;
  family: string;
  sideFocus: "white" | "black" | "both";
  recommendedMoves: string[]; // SAN list of good moves from here
  isMainline: boolean;
  explanation: string;
  commonMistakes: CommonMistake[];
  tags: OpeningTag[];
  planBullets?: string[];
  tacticalIdeas?: string[];
}

export interface CommonMistake {
  moveSan: string;
  refutationSanLine: string[];
  explanation: string;
}

export type OpeningTag =
  | "develop"
  | "center"
  | "kingSafety"
  | "tactic"
  | "trap"
  | "pawnBreak"
  | "initiative"
  | "endgame"
  | "positional"
  | "exchange"
  | "sacrifice"
  | "pin"
  | "fork"
  | "skewer"
  | "discovery";

// ─── Engine / Eval Types ─────────────────────────────────────────

export interface EngineEval {
  fen: string;
  scoreCp?: number;
  mate?: number;
  bestLineUci: string[];
  pvSan?: string[];
  depth?: number;
  nodes?: number;
  multiPv?: number;
  timestamp: number;
}

export interface EngineCandidate {
  moveUci: string;
  moveSan: string;
  scoreCp?: number;
  mate?: number;
  pvSan?: string[];
}

export interface EvalOptions {
  multiPv?: number;
  signal?: AbortSignal;
}

// ─── Critique Types ──────────────────────────────────────────────

export type CritiqueLabel = "Best" | "Good" | "Inaccuracy" | "Mistake" | "Blunder";

export interface CritiqueResult {
  label: CritiqueLabel;
  deltaCp: number;
  bestMoveSan: string;
  bestLineSan: string[];
  playedMoveSan: string;
  explanation: string;
  openingContext?: string;
}

export const CRITIQUE_THRESHOLDS = {
  best: 15,
  good: 60,
  inaccuracy: 150,
  mistake: 300,
} as const;

// ─── Training Types ──────────────────────────────────────────────

export type TrainingMode = "guided" | "quiz" | "drill";

export interface TrainingCard {
  id: string;
  fen: string;
  promptSide: "w" | "b";
  correctMoveSan: string;
  openingName: string;
  eco: string;
  explanation: string;
  tags: OpeningTag[];
  source: "repertoire" | "mistake" | "tactic";
  // SM-2 fields
  interval: number; // days
  easeFactor: number;
  dueDate: number; // epoch ms
  lapses: number;
  lastReview?: number;
}

export interface TrainingAttempt {
  id: string;
  cardId: string;
  timestamp: number;
  correct: boolean;
  movePlayed: string;
  hintUsed: boolean;
  timeMs: number;
  grade: number; // 0-5
}

// ─── Game / Analysis Types ───────────────────────────────────────

export interface GameRecord {
  id: string;
  pgn: string;
  white: string;
  black: string;
  result: string;
  date?: string;
  event?: string;
  openingName?: string;
  openingEco?: string;
  theoryDepartureMove?: number;
  openingAccuracy?: number;
  importedAt: number;
  analyzed: boolean;
}

export interface MoveAnalysis {
  moveNumber: number;
  side: "w" | "b";
  moveSan: string;
  fen: string;
  fenBefore: string;
  evalBefore?: EngineEval;
  evalAfter?: EngineEval;
  critique?: CritiqueResult;
  isTheoryMove?: boolean;
}

export interface KeyMoment {
  moveNumber: number;
  side: "w" | "b";
  moveSan: string;
  fen: string;
  evalSwing: number;
  label: CritiqueLabel;
  bestMoveSan: string;
  explanation: string;
}

// ─── Progress Types ──────────────────────────────────────────────

export interface ProgressStats {
  totalDrills: number;
  dueToday: number;
  accuracyByFamily: Record<string, number>;
  streakDays: number;
  lastTrainingDate?: number;
  commonMistakeThemes: string[];
}
