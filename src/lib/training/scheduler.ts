import type { TrainingCard } from "@/lib/types";

/**
 * SM-2 Spaced Repetition Scheduler (simplified).
 *
 * Grade scale:
 *   0 — total blackout
 *   1 — wrong, but recognized correct answer
 *   2 — wrong, but correct answer seemed easy to recall
 *   3 — correct with serious difficulty / hints
 *   4 — correct with some hesitation
 *   5 — perfect recall, instant
 */

const MIN_EASE = 1.3;
const DEFAULT_EASE = 2.5;
const DEFAULT_INTERVAL = 1; // 1 day

export function createCard(
  partial: Omit<TrainingCard, "interval" | "easeFactor" | "dueDate" | "lapses">,
): TrainingCard {
  return {
    ...partial,
    interval: DEFAULT_INTERVAL,
    easeFactor: DEFAULT_EASE,
    dueDate: Date.now(), // due immediately
    lapses: 0,
  };
}

/**
 * Grade a card after a review attempt.
 * Returns an updated card with new interval, ease, and due date.
 */
export function gradeCard(card: TrainingCard, grade: number): TrainingCard {
  const g = Math.max(0, Math.min(5, Math.round(grade)));

  let { interval, easeFactor, lapses } = card;

  if (g < 3) {
    // Failed — reset interval, increment lapses
    lapses += 1;
    interval = 1;
  } else {
    // Passed — extend interval
    if (interval <= 1) {
      interval = 1;
    } else if (interval === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
  }

  // Update ease factor (SM-2 formula)
  easeFactor = easeFactor + (0.1 - (5 - g) * (0.08 + (5 - g) * 0.02));
  if (easeFactor < MIN_EASE) easeFactor = MIN_EASE;

  const dueDate = Date.now() + interval * 24 * 60 * 60 * 1000;

  return {
    ...card,
    interval,
    easeFactor,
    dueDate,
    lapses,
    lastReview: Date.now(),
  };
}

/**
 * Compute grade from attempt data.
 */
export function computeGrade(correct: boolean, hintUsed: boolean, timeMs: number): number {
  if (!correct) {
    return hintUsed ? 1 : 0;
  }
  if (hintUsed) return 3;
  if (timeMs < 5000) return 5;
  if (timeMs < 15000) return 4;
  return 3;
}

/**
 * Get cards due for review.
 */
export function filterDueCards(cards: TrainingCard[], now: number = Date.now()): TrainingCard[] {
  return cards.filter((c) => c.dueDate <= now);
}

/**
 * Sort cards by priority: overdue first (most overdue first), then by ease (harder first).
 */
export function sortByPriority(cards: TrainingCard[]): TrainingCard[] {
  const now = Date.now();
  return [...cards].sort((a, b) => {
    const overdueA = now - a.dueDate;
    const overdueB = now - b.dueDate;
    if (overdueA !== overdueB) return overdueB - overdueA; // most overdue first
    return a.easeFactor - b.easeFactor; // harder cards first
  });
}
