import { describe, it, expect } from "vitest";
import { normalizeFen, fenToKey, sideToMove } from "../src/lib/chess/fen";

describe("normalizeFen", () => {
  it("should strip halfmove clock and fullmove number", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
    expect(normalizeFen(fen)).toBe(
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3",
    );
  });

  it("should normalize identical positions reached via different move orders", () => {
    // Position after 1.d4 Nf6 2.c4 vs 1.c4 Nf6 2.d4 — same position, different halfmove clocks
    const fen1 =
      "rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3 0 2";
    const fen2 =
      "rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3 0 3";
    expect(normalizeFen(fen1)).toBe(normalizeFen(fen2));
  });

  it("should preserve en passant square in normalization", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
    expect(normalizeFen(fen)).toContain("e3");
  });

  it("should return original string if less than 4 parts", () => {
    const short = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
    expect(normalizeFen(short)).toBe(short);
  });
});

describe("fenToKey", () => {
  it("should replace spaces with underscores", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
    const key = fenToKey(fen);
    expect(key).not.toContain(" ");
    expect(key).toContain("_");
  });
});

describe("sideToMove", () => {
  it("should return 'w' for white to move", () => {
    expect(
      sideToMove("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"),
    ).toBe("w");
  });

  it("should return 'b' for black to move", () => {
    expect(
      sideToMove(
        "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
      ),
    ).toBe("b");
  });
});
