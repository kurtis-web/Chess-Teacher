import { Chess } from "chess.js";

/**
 * Apply a sequence of SAN moves to a position, returning the final FEN.
 */
export function applyMoves(fen: string, moves: string[]): string {
  const game = new Chess(fen);
  for (const san of moves) {
    const result = game.move(san);
    if (!result) throw new Error(`Illegal move: ${san} in position ${game.fen()}`);
  }
  return game.fen();
}

/**
 * Apply a sequence of SAN moves to the starting position.
 */
export function applyMovesFromStart(moves: string[]): string {
  return applyMoves("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", moves);
}

/**
 * Convert a UCI move (e.g., "e2e4") to SAN in the given position.
 */
export function uciToSan(fen: string, uci: string): string {
  const game = new Chess(fen);
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;
  const move = game.move({ from, to, promotion });
  if (!move) throw new Error(`Invalid UCI move ${uci} in position ${fen}`);
  return move.san;
}

/**
 * Convert a SAN move to UCI in the given position.
 */
export function sanToUci(fen: string, san: string): string {
  const game = new Chess(fen);
  const move = game.move(san);
  if (!move) throw new Error(`Invalid SAN move ${san} in position ${fen}`);
  return move.from + move.to + (move.promotion || "");
}

/**
 * Get all legal moves in the position as SAN strings.
 */
export function legalMovesSan(fen: string): string[] {
  const game = new Chess(fen);
  return game.moves();
}

/**
 * Check if a SAN move is legal in the given position.
 */
export function isLegalMove(fen: string, san: string): boolean {
  const game = new Chess(fen);
  try {
    const result = game.move(san);
    return result !== null;
  } catch {
    return false;
  }
}

/**
 * Convert a sequence of UCI moves to SAN, walking the position forward.
 */
export function uciLineToSan(fen: string, uciMoves: string[]): string[] {
  const game = new Chess(fen);
  const sans: string[] = [];
  for (const uci of uciMoves) {
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    const move = game.move({ from, to, promotion });
    if (!move) break;
    sans.push(move.san);
  }
  return sans;
}
