/**
 * FEN normalization and utilities.
 * For transposition matching we normalize to: piece placement + side to move + castling + ep square.
 * We drop the halfmove clock and fullmove number.
 */

export function normalizeFen(fen: string): string {
  const parts = fen.split(" ");
  if (parts.length < 4) return fen;
  // pieces, side, castling, ep — drop halfmove clock + fullmove number
  return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
}

export function fenToKey(fen: string): string {
  return normalizeFen(fen).replace(/\s+/g, "_");
}

export function getStartingFen(): string {
  return "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
}

export function sideToMove(fen: string): "w" | "b" {
  const parts = fen.split(" ");
  return (parts[1] as "w" | "b") || "w";
}
