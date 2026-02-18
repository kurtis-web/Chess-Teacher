import { db } from "./db";
import type { TrainingCard, TrainingAttempt } from "@/lib/types";

// ─── TrainingCard CRUD ──────────────────────────────────────────

/**
 * Return all cards whose dueDate is at or before the given timestamp.
 */
export async function getCardsDue(now: number): Promise<TrainingCard[]> {
  return db.trainingCards.where("dueDate").belowOrEqual(now).toArray();
}

/**
 * Return all cards that originate from a specific source
 * ("repertoire" | "mistake" | "tactic").
 */
export async function getCardsBySource(
  source: TrainingCard["source"],
): Promise<TrainingCard[]> {
  return db.trainingCards.where("source").equals(source).toArray();
}

/**
 * Insert a new card or update an existing one (matched by id).
 */
export async function upsertCard(card: TrainingCard): Promise<void> {
  await db.trainingCards.put(card);
}

/**
 * Delete a single training card by id.
 */
export async function deleteCard(id: string): Promise<void> {
  await db.trainingCards.delete(id);
}

/**
 * Return every training card in the table.
 */
export async function getAllCards(): Promise<TrainingCard[]> {
  return db.trainingCards.toArray();
}

/**
 * Retrieve a single training card by id, or undefined if not found.
 */
export async function getCard(id: string): Promise<TrainingCard | undefined> {
  return db.trainingCards.get(id);
}

// ─── TrainingAttempt CRUD ───────────────────────────────────────

/**
 * Record a new training attempt.
 */
export async function saveAttempt(attempt: TrainingAttempt): Promise<void> {
  await db.trainingAttempts.put(attempt);
}

/**
 * Get all attempts for a specific card, sorted newest-first.
 */
export async function getAttemptsByCard(
  cardId: string,
): Promise<TrainingAttempt[]> {
  return db.trainingAttempts
    .where("cardId")
    .equals(cardId)
    .reverse()
    .sortBy("timestamp");
}

/**
 * Get all training attempts across every card.
 */
export async function getAllAttempts(): Promise<TrainingAttempt[]> {
  return db.trainingAttempts.toArray();
}

/**
 * Delete a single training attempt by id.
 */
export async function deleteAttempt(id: string): Promise<void> {
  await db.trainingAttempts.delete(id);
}
