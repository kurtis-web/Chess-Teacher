import { describe, it, expect } from "vitest";
import { parsePgn, pgnToMoves, generateAnnotatedPgn } from "../src/lib/chess/pgn";

describe("parsePgn", () => {
  it("should parse a simple game", () => {
    const pgn = `[Event "Test"]
[White "Player1"]
[Black "Player2"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0`;

    const games = parsePgn(pgn);
    expect(games.length).toBe(1);
    expect(games[0].moves.length).toBe(6);
    expect(games[0].moves[0].san).toBe("e4");
    expect(games[0].moves[0].side).toBe("w");
    expect(games[0].moves[1].san).toBe("e5");
    expect(games[0].moves[1].side).toBe("b");
    expect(games[0].result).toBe("1-0");
  });

  it("should parse PGN without headers", () => {
    const pgn = "1. d4 d5 2. c4 e6 *";
    const games = parsePgn(pgn);
    expect(games.length).toBe(1);
    expect(games[0].moves.length).toBe(4);
  });

  it("should track FEN at each position", () => {
    const pgn = "1. e4 e5 *";
    const games = parsePgn(pgn);
    const game = games[0];

    // After 1. e4
    expect(game.moves[0].fen).toContain("4P3"); // e4 pawn on 4th rank
    // After 1... e5
    expect(game.moves[1].fen).toContain("4p3"); // e5 pawn on 5th rank
  });

  it("should handle empty PGN", () => {
    const games = parsePgn("");
    expect(games.length).toBe(0);
  });
});

describe("pgnToMoves", () => {
  it("should extract move list from PGN", () => {
    const pgn = "1. e4 e5 2. Nf3 Nc6";
    const moves = pgnToMoves(pgn);
    expect(moves).toEqual(["e4", "e5", "Nf3", "Nc6"]);
  });

  it("should return empty array for invalid PGN", () => {
    const moves = pgnToMoves("not a valid pgn xyz");
    expect(moves).toEqual([]);
  });
});

describe("generateAnnotatedPgn", () => {
  it("should generate PGN with comments", () => {
    const headers = { White: "Player1", Black: "Player2", Result: "1-0" };
    const moves = [
      { san: "e4" },
      { san: "e5" },
      { san: "Bc4", comment: "Italian Game" },
    ];
    const result = generateAnnotatedPgn(headers, moves, "1-0");

    expect(result).toContain('[White "Player1"]');
    expect(result).toContain("1. e4");
    expect(result).toContain("{ Italian Game }");
    expect(result).toContain("1-0");
  });
});
