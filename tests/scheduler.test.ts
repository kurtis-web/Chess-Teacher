import { describe, it, expect } from "vitest";
import {
  createCard,
  gradeCard,
  computeGrade,
  filterDueCards,
  sortByPriority,
} from "../src/lib/training/scheduler";

describe("createCard", () => {
  it("should create a card with default SM-2 values", () => {
    const card = createCard({
      id: "test-1",
      fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
      promptSide: "b",
      correctMoveSan: "e5",
      openingName: "King's Pawn",
      eco: "B00",
      explanation: "Play e5 for central control.",
      tags: ["center"],
      source: "repertoire",
    });

    expect(card.interval).toBe(1);
    expect(card.easeFactor).toBe(2.5);
    expect(card.lapses).toBe(0);
    expect(card.dueDate).toBeLessThanOrEqual(Date.now());
  });
});

describe("gradeCard", () => {
  it("should increase interval for grade >= 3", () => {
    const card = createCard({
      id: "test-1",
      fen: "test",
      promptSide: "w",
      correctMoveSan: "e4",
      openingName: "Test",
      eco: "A00",
      explanation: "Test",
      tags: [],
      source: "repertoire",
    });

    const updated = gradeCard({ ...card, interval: 6 }, 4);
    expect(updated.interval).toBeGreaterThan(6);
    expect(updated.lapses).toBe(0);
  });

  it("should reset interval for grade < 3", () => {
    const card = createCard({
      id: "test-1",
      fen: "test",
      promptSide: "w",
      correctMoveSan: "e4",
      openingName: "Test",
      eco: "A00",
      explanation: "Test",
      tags: [],
      source: "repertoire",
    });

    const updated = gradeCard({ ...card, interval: 10 }, 1);
    expect(updated.interval).toBe(1);
    expect(updated.lapses).toBe(1);
  });

  it("should not let ease factor drop below 1.3", () => {
    const card = createCard({
      id: "test-1",
      fen: "test",
      promptSide: "w",
      correctMoveSan: "e4",
      openingName: "Test",
      eco: "A00",
      explanation: "Test",
      tags: [],
      source: "repertoire",
    });

    // Repeatedly fail
    let c = card;
    for (let i = 0; i < 10; i++) {
      c = gradeCard(c, 0);
    }
    expect(c.easeFactor).toBeGreaterThanOrEqual(1.3);
  });
});

describe("computeGrade", () => {
  it("should give 5 for fast correct answer without hint", () => {
    expect(computeGrade(true, false, 2000)).toBe(5);
  });

  it("should give 4 for moderate-speed correct answer without hint", () => {
    expect(computeGrade(true, false, 10000)).toBe(4);
  });

  it("should give 3 for correct answer with hint", () => {
    expect(computeGrade(true, true, 2000)).toBe(3);
  });

  it("should give 0 for incorrect without hint", () => {
    expect(computeGrade(false, false, 2000)).toBe(0);
  });

  it("should give 1 for incorrect with hint", () => {
    expect(computeGrade(false, true, 2000)).toBe(1);
  });
});

describe("filterDueCards", () => {
  it("should return cards that are due", () => {
    const now = Date.now();
    const cards = [
      createCard({
        id: "1",
        fen: "test",
        promptSide: "w",
        correctMoveSan: "e4",
        openingName: "Test",
        eco: "A00",
        explanation: "",
        tags: [],
        source: "repertoire",
      }),
      {
        ...createCard({
          id: "2",
          fen: "test",
          promptSide: "w",
          correctMoveSan: "d4",
          openingName: "Test",
          eco: "A00",
          explanation: "",
          tags: [],
          source: "repertoire",
        }),
        dueDate: now + 86400000, // due tomorrow
      },
    ];

    const due = filterDueCards(cards, now);
    expect(due.length).toBe(1);
    expect(due[0].id).toBe("1");
  });
});

describe("sortByPriority", () => {
  it("should sort most overdue cards first", () => {
    const now = Date.now();
    const cards = [
      {
        ...createCard({
          id: "a",
          fen: "test",
          promptSide: "w" as const,
          correctMoveSan: "e4",
          openingName: "Test",
          eco: "A00",
          explanation: "",
          tags: [],
          source: "repertoire" as const,
        }),
        dueDate: now - 1000, // 1 second overdue
      },
      {
        ...createCard({
          id: "b",
          fen: "test",
          promptSide: "w" as const,
          correctMoveSan: "d4",
          openingName: "Test",
          eco: "A00",
          explanation: "",
          tags: [],
          source: "repertoire" as const,
        }),
        dueDate: now - 86400000, // 1 day overdue
      },
    ];

    const sorted = sortByPriority(cards);
    expect(sorted[0].id).toBe("b"); // most overdue first
  });
});
