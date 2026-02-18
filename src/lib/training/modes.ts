import { Chess } from "chess.js";
import type { OpeningLineNode, TrainingCard, CritiqueResult, CritiqueLabel } from "@/lib/types";
import { CRITIQUE_THRESHOLDS } from "@/lib/types";

// ─── Guided Mode ─────────────────────────────────────────────────

export interface GuidedState {
  currentNode: OpeningLineNode;
  movePath: string[];
  userSide: "w" | "b";
  moveHistory: string[];
}

export function getGuidedHint(node: OpeningLineNode): string {
  if (node.recommendedMoves.length > 0) {
    return `Consider: ${node.recommendedMoves.join(", ")}. ${node.explanation}`;
  }
  return node.explanation;
}

export function checkGuidedMove(
  node: OpeningLineNode,
  moveSan: string,
): { correct: boolean; feedback: string } {
  const isRecommended = node.recommendedMoves.includes(moveSan);

  if (isRecommended) {
    return { correct: true, feedback: `Correct! ${node.explanation}` };
  }

  // Check if it's a known mistake
  const mistake = node.commonMistakes.find((m) => m.moveSan === moveSan);
  if (mistake) {
    const refLine = mistake.refutationSanLine.join(" ");
    return {
      correct: false,
      feedback: `Wrong. ${mistake.explanation} Refutation: ${refLine}`,
    };
  }

  return {
    correct: false,
    feedback: `Not the theory move. Best here: ${node.recommendedMoves.join(" or ")}. ${node.explanation}`,
  };
}

// ─── Quiz Mode ───────────────────────────────────────────────────

export interface QuizQuestion {
  fen: string;
  openingName: string;
  correctMoves: string[];
  explanation: string;
  hints: string[];
}

export function createQuizFromNode(node: OpeningLineNode): QuizQuestion {
  const hints: string[] = [];
  if (node.tags.length > 0) {
    hints.push(`Think about: ${node.tags.join(", ")}`);
  }
  if (node.planBullets && node.planBullets.length > 0) {
    hints.push(node.planBullets[0]);
  }
  return {
    fen: node.fen,
    openingName: node.openingName,
    correctMoves: node.recommendedMoves,
    explanation: node.explanation,
    hints,
  };
}

// ─── Critique Engine ─────────────────────────────────────────────

const MATE_CP = 10000;

export function mateToCP(mate: number): number {
  if (mate > 0) return MATE_CP - mate * 10;
  return -MATE_CP - mate * 10;
}

export function evalToCP(scoreCp?: number, mate?: number): number {
  if (mate !== undefined && mate !== null) return mateToCP(mate);
  return scoreCp ?? 0;
}

export function classifyDelta(deltaCp: number): CritiqueLabel {
  const d = Math.abs(deltaCp);
  if (d <= CRITIQUE_THRESHOLDS.best) return "Best";
  if (d <= CRITIQUE_THRESHOLDS.good) return "Good";
  if (d <= CRITIQUE_THRESHOLDS.inaccuracy) return "Inaccuracy";
  if (d <= CRITIQUE_THRESHOLDS.mistake) return "Mistake";
  return "Blunder";
}

export function buildCritique(
  playedMoveSan: string,
  bestMoveSan: string,
  bestLineSan: string[],
  bestEvalCp: number,
  playedEvalCp: number,
  openingContext?: string,
): CritiqueResult {
  const deltaCp = bestEvalCp - playedEvalCp;
  const label = classifyDelta(deltaCp);

  let explanation = "";
  switch (label) {
    case "Best":
      explanation = `Strong move. You found the best continuation.`;
      break;
    case "Good":
      explanation = `Solid choice. Slightly more precise was ${bestMoveSan}.`;
      break;
    case "Inaccuracy":
      explanation = `Inaccuracy. ${bestMoveSan} was better — it maintains the initiative. You lost about ${Math.round(deltaCp / 100 * 10) / 10} of a pawn.`;
      break;
    case "Mistake":
      explanation = `Mistake. ${bestMoveSan} was needed here. You gave away ${Math.round(deltaCp / 100 * 10) / 10} pawns worth of advantage.`;
      break;
    case "Blunder":
      explanation = `Blunder! ${bestMoveSan} was critical. This move costs you ${Math.round(deltaCp / 100 * 10) / 10} pawns or allows a forcing sequence.`;
      break;
  }

  if (openingContext) {
    explanation += ` ${openingContext}`;
  }

  return {
    label,
    deltaCp,
    bestMoveSan,
    bestLineSan,
    playedMoveSan,
    explanation,
    openingContext,
  };
}

/**
 * Convert training card to a drill prompt.
 */
export function cardToPrompt(card: TrainingCard): string {
  const side = card.promptSide === "w" ? "White" : "Black";
  return `Find the best move for ${side} in the ${card.openingName} (${card.eco}).`;
}
