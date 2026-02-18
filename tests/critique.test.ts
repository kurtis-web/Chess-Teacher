import { describe, it, expect } from "vitest";
import { classifyDelta, evalToCP, buildCritique } from "../src/lib/training/modes";

describe("classifyDelta", () => {
  it('should classify <= 15 as "Best"', () => {
    expect(classifyDelta(0)).toBe("Best");
    expect(classifyDelta(15)).toBe("Best");
    expect(classifyDelta(-10)).toBe("Best");
  });

  it('should classify 16-60 as "Good"', () => {
    expect(classifyDelta(30)).toBe("Good");
    expect(classifyDelta(60)).toBe("Good");
  });

  it('should classify 61-150 as "Inaccuracy"', () => {
    expect(classifyDelta(100)).toBe("Inaccuracy");
    expect(classifyDelta(150)).toBe("Inaccuracy");
  });

  it('should classify 151-300 as "Mistake"', () => {
    expect(classifyDelta(200)).toBe("Mistake");
    expect(classifyDelta(300)).toBe("Mistake");
  });

  it('should classify > 300 as "Blunder"', () => {
    expect(classifyDelta(301)).toBe("Blunder");
    expect(classifyDelta(500)).toBe("Blunder");
  });
});

describe("evalToCP", () => {
  it("should return scoreCp when provided", () => {
    expect(evalToCP(150, undefined)).toBe(150);
  });

  it("should convert mate to large cp value", () => {
    const cp = evalToCP(undefined, 3);
    expect(cp).toBeGreaterThan(9000);
  });

  it("should return negative for mate against", () => {
    const cp = evalToCP(undefined, -3);
    expect(cp).toBeLessThan(-9000);
  });

  it("should return 0 when nothing provided", () => {
    expect(evalToCP(undefined, undefined)).toBe(0);
  });
});

describe("buildCritique", () => {
  it('should label as "Best" when delta is small', () => {
    const result = buildCritique("e4", "e4", ["e4", "e5"], 50, 45);
    expect(result.label).toBe("Best");
    expect(result.playedMoveSan).toBe("e4");
    expect(result.bestMoveSan).toBe("e4");
  });

  it('should label as "Blunder" for large delta', () => {
    const result = buildCritique("h3", "Nf3", ["Nf3", "d5"], 50, -300);
    expect(result.label).toBe("Blunder");
    expect(result.deltaCp).toBe(350);
    expect(result.explanation).toContain("Blunder");
  });

  it("should include opening context when provided", () => {
    const result = buildCritique(
      "h3",
      "Nf3",
      ["Nf3"],
      50,
      -100,
      "You violated the develop-pieces-first principle.",
    );
    expect(result.explanation).toContain("develop-pieces-first");
  });
});
