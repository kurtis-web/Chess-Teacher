import type {
  MoveAnalysis,
  KeyMoment,
  CritiqueResult,
  EngineEval,
  GameRecord,
  TrainingCard,
} from "@/lib/types";
import type { ParsedGame } from "@/lib/chess/pgn";
import { normalizeFen } from "@/lib/chess/fen";
import { detectOpeningFromMoves } from "@/lib/openings/matcher";
import { getFenIndex } from "@/lib/openings/loader";
import { evalToCP, classifyDelta, buildCritique } from "@/lib/training/modes";
import { createCard } from "@/lib/training/scheduler";

export interface AnalysisResult {
  openingName: string | null;
  openingEco: string | null;
  theoryDepartureMove: number;
  openingAccuracy: number;
  moveAnalyses: MoveAnalysis[];
  keyMoments: KeyMoment[];
  missedTactics: KeyMoment[];
  annotatedMoves: { san: string; comment?: string }[];
}

export type EvalFn = (fen: string, multiPv?: number) => Promise<EngineEval | null>;

/**
 * Analyze a parsed game.
 * evalFn allows dependency injection of the engine eval.
 * criticalOnly: if true, only evaluates every Nth move + around big swings.
 */
export async function analyzeGame(
  game: ParsedGame,
  evalFn: EvalFn,
  criticalOnly: boolean = false,
  onProgress?: (pct: number) => void,
): Promise<AnalysisResult> {
  const fenIndex = getFenIndex();
  const { opening, departureMove } = detectOpeningFromMoves(game.moves, fenIndex);

  const moveAnalyses: MoveAnalysis[] = [];
  const keyMoments: KeyMoment[] = [];
  const missedTactics: KeyMoment[] = [];
  const annotatedMoves: { san: string; comment?: string }[] = [];

  let prevEval: EngineEval | null = null;
  let theoryMoves = 0;

  for (let i = 0; i < game.moves.length; i++) {
    const move = game.moves[i];
    const isTheory = i < departureMove;
    if (isTheory) theoryMoves++;

    // In critical-only mode, skip non-critical positions
    const shouldEval =
      !criticalOnly || i < 10 || i % 3 === 0 || i === game.moves.length - 1;

    let evalBefore: EngineEval | null = null;
    let evalAfter: EngineEval | null = null;
    let critique: CritiqueResult | undefined;

    if (shouldEval) {
      evalBefore = prevEval || (await evalFn(move.fenBefore));
      evalAfter = await evalFn(move.fen);

      if (evalBefore && evalAfter) {
        const bestCp = evalToCP(evalBefore.scoreCp, evalBefore.mate);
        const playedCp = evalToCP(evalAfter.scoreCp, evalAfter.mate);

        // From the side-that-moved perspective
        const sideMultiplier = move.side === "w" ? 1 : -1;
        const bestFromSide = bestCp * sideMultiplier;
        const playedFromSide = -playedCp * sideMultiplier; // after opponent perspective flips

        // Actually: bestEval is the eval of the best move from before-position for the side to move
        // playedEval is the eval after the played move (from the opponent's perspective, so we negate)
        const delta = bestFromSide - (-playedCp * sideMultiplier);

        // Simpler approach: compare eval before (from side's view) with eval after (negated for side's view)
        const evalBeforeForSide = bestCp * sideMultiplier;
        const evalAfterForSide = -playedCp * sideMultiplier; // negate because it's now opponent's turn
        const actualDelta = evalBeforeForSide - evalAfterForSide;

        const bestMoveSan =
          evalBefore.pvSan && evalBefore.pvSan.length > 0
            ? evalBefore.pvSan[0]
            : "...";
        const bestLine = evalBefore.pvSan?.slice(0, 6) || [];

        critique = buildCritique(
          move.san,
          bestMoveSan,
          bestLine,
          evalBeforeForSide,
          evalAfterForSide,
        );

        // Track key moments (swings > 60cp)
        if (Math.abs(actualDelta) > 60) {
          const moment: KeyMoment = {
            moveNumber: move.moveNumber,
            side: move.side,
            moveSan: move.san,
            fen: move.fen,
            evalSwing: actualDelta,
            label: classifyDelta(actualDelta),
            bestMoveSan,
            explanation: critique.explanation,
          };
          keyMoments.push(moment);

          // Missed tactics: large swings where best move was much better
          if (Math.abs(actualDelta) > 150) {
            missedTactics.push(moment);
          }
        }
      }

      prevEval = evalAfter;
    }

    moveAnalyses.push({
      moveNumber: move.moveNumber,
      side: move.side,
      moveSan: move.san,
      fen: move.fen,
      fenBefore: move.fenBefore,
      evalBefore: evalBefore || undefined,
      evalAfter: evalAfter || undefined,
      critique,
      isTheoryMove: isTheory,
    });

    // Build annotated move
    let comment: string | undefined;
    if (critique && critique.label !== "Best" && critique.label !== "Good") {
      comment = `[${critique.label}] ${critique.explanation}`;
    }
    annotatedMoves.push({ san: move.san, comment });

    if (onProgress) {
      onProgress(Math.round(((i + 1) / game.moves.length) * 100));
    }
  }

  // Opening accuracy: % of theory moves in the first N moves
  const openingMoves = Math.min(game.moves.length, 20);
  const openingAccuracy =
    openingMoves > 0 ? Math.round((theoryMoves / openingMoves) * 100) : 0;

  return {
    openingName: opening?.name || null,
    openingEco: opening?.eco || null,
    theoryDepartureMove: departureMove,
    openingAccuracy,
    moveAnalyses,
    keyMoments: keyMoments.sort((a, b) => Math.abs(b.evalSwing) - Math.abs(a.evalSwing)).slice(0, 5),
    missedTactics,
    annotatedMoves,
  };
}

/**
 * Create drill cards from key moments in a game.
 */
export function createDrillsFromAnalysis(
  keyMoments: KeyMoment[],
  game: ParsedGame,
): TrainingCard[] {
  return keyMoments
    .filter((m) => m.label !== "Best" && m.label !== "Good")
    .map((moment) =>
      createCard({
        id: `drill-${Date.now()}-${moment.moveNumber}-${moment.side}`,
        fen: moment.fen,
        promptSide: moment.side,
        correctMoveSan: moment.bestMoveSan,
        openingName: game.headers["Opening"] || "Unknown",
        eco: "",
        explanation: moment.explanation,
        tags: ["tactic"],
        source: "mistake",
      }),
    );
}
