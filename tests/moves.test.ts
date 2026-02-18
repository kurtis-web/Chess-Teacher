import { describe, it, expect } from "vitest";
import {
  applyMoves,
  applyMovesFromStart,
  uciToSan,
  sanToUci,
  legalMovesSan,
  isLegalMove,
  uciLineToSan,
} from "../src/lib/chess/moves";

describe("applyMovesFromStart", () => {
  it("should apply moves from the starting position", () => {
    const fen = applyMovesFromStart(["e4", "e5", "Nf3"]);
    expect(fen).toContain("4p3"); // e5 pawn
    expect(fen).toContain("5N2"); // Nf3
  });

  it("should throw on illegal moves", () => {
    expect(() => applyMovesFromStart(["e4", "e5", "Qh5", "Nc6", "Bc4"])).not.toThrow();
    expect(() => applyMovesFromStart(["e4", "e4"])).toThrow();
  });
});

describe("applyMoves", () => {
  it("should apply moves from a given FEN", () => {
    const startFen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
    const result = applyMoves(startFen, ["e5"]);
    expect(result).toContain("4p3");
  });
});

describe("uciToSan", () => {
  it("should convert e2e4 to e4 from starting position", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    expect(uciToSan(fen, "e2e4")).toBe("e4");
  });

  it("should convert knight moves", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1";
    // Wait, it's black's turn after e4... let's use correct FEN
    const fen2 = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2";
    expect(uciToSan(fen2, "g1f3")).toBe("Nf3");
  });
});

describe("sanToUci", () => {
  it("should convert e4 to e2e4 from starting position", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    expect(sanToUci(fen, "e4")).toBe("e2e4");
  });
});

describe("legalMovesSan", () => {
  it("should return 20 legal moves from starting position", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const moves = legalMovesSan(fen);
    expect(moves.length).toBe(20);
    expect(moves).toContain("e4");
    expect(moves).toContain("d4");
  });
});

describe("isLegalMove", () => {
  it("should return true for legal moves", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    expect(isLegalMove(fen, "e4")).toBe(true);
  });

  it("should return false for illegal moves", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    expect(isLegalMove(fen, "e5")).toBe(false);
  });
});

describe("uciLineToSan", () => {
  it("should convert a line of UCI moves to SAN", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const sans = uciLineToSan(fen, ["e2e4", "e7e5", "g1f3"]);
    expect(sans).toEqual(["e4", "e5", "Nf3"]);
  });
});
