import { Chess } from "chess.js";

export interface ParsedGame {
  headers: Record<string, string>;
  moves: { san: string; fen: string; fenBefore: string; moveNumber: number; side: "w" | "b" }[];
  result: string;
  pgn: string;
}

/**
 * Parse a PGN string into structured game data.
 * Supports multiple games — returns array.
 */
export function parsePgn(pgn: string): ParsedGame[] {
  if (!pgn || !pgn.trim()) return [];

  const games: ParsedGame[] = [];
  // Split on double newlines followed by [ to separate multiple games
  const chunks = splitPgnGames(pgn);

  for (const chunk of chunks) {
    try {
      const game = parseSinglePgn(chunk.trim());
      if (game && game.moves.length > 0) games.push(game);
    } catch {
      // Skip unparseable games
    }
  }
  return games;
}

function splitPgnGames(pgn: string): string[] {
  const games: string[] = [];
  let current = "";
  const lines = pgn.split("\n");

  for (const line of lines) {
    if (line.startsWith("[Event ") && current.trim().length > 0) {
      games.push(current);
      current = "";
    }
    current += line + "\n";
  }
  if (current.trim().length > 0) {
    games.push(current);
  }
  return games.length > 0 ? games : [pgn];
}

function parseSinglePgn(pgn: string): ParsedGame | null {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch {
    // Try stripping comments/variations and loading again
    const stripped = pgn
      .replace(/\{[^}]*\}/g, "")
      .replace(/\([^)]*\)/g, "")
      .trim();
    try {
      chess.loadPgn(stripped);
    } catch {
      return null;
    }
  }

  const headers: Record<string, string> = {};
  const headerObj = chess.header();
  for (const [key, value] of Object.entries(headerObj)) {
    if (value != null) headers[key] = value;
  }

  // Replay moves to get FEN at each position
  const history = chess.history();
  const replay = new Chess();
  const moves: ParsedGame["moves"] = [];

  for (let i = 0; i < history.length; i++) {
    const fenBefore = replay.fen();
    const side: "w" | "b" = replay.turn() === "w" ? "w" : "b";
    const moveNumber = Math.floor(i / 2) + 1;
    replay.move(history[i]);
    moves.push({
      san: history[i],
      fen: replay.fen(),
      fenBefore,
      moveNumber,
      side,
    });
  }

  const result = headers["Result"] || "*";

  return { headers, moves, result, pgn };
}

/**
 * Generate annotated PGN with comments for each critique.
 */
export function generateAnnotatedPgn(
  headers: Record<string, string>,
  moves: { san: string; comment?: string }[],
  result: string,
): string {
  let pgn = "";
  for (const [key, value] of Object.entries(headers)) {
    pgn += `[${key} "${value}"]\n`;
  }
  pgn += "\n";

  for (let i = 0; i < moves.length; i++) {
    const moveNum = Math.floor(i / 2) + 1;
    if (i % 2 === 0) {
      pgn += `${moveNum}. `;
    }
    pgn += moves[i].san;
    if (moves[i].comment) {
      pgn += ` { ${moves[i].comment} }`;
    }
    pgn += " ";
  }
  pgn += result;
  return pgn.trim();
}

/**
 * Extract just the move list from a PGN string as SAN array.
 */
export function pgnToMoves(pgn: string): string[] {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
    return chess.history();
  } catch {
    return [];
  }
}
