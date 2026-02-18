import { db } from "./db";
import type { GameRecord } from "@/lib/types";

// ─── GameRecord CRUD ────────────────────────────────────────────

/**
 * Insert or update a game record (matched by id).
 */
export async function saveGame(game: GameRecord): Promise<void> {
  await db.games.put(game);
}

/**
 * Return all games sorted by importedAt descending (newest first).
 */
export async function getGames(): Promise<GameRecord[]> {
  return db.games.orderBy("importedAt").reverse().toArray();
}

/**
 * Retrieve a single game by id, or undefined if not found.
 */
export async function getGame(id: string): Promise<GameRecord | undefined> {
  return db.games.get(id);
}

/**
 * Delete a single game by id.
 */
export async function deleteGame(id: string): Promise<void> {
  await db.games.delete(id);
}

// ─── Bulk Export / Import ───────────────────────────────────────

export interface ExportedData {
  trainingCards: unknown[];
  trainingAttempts: unknown[];
  games: unknown[];
  evalCache: unknown[];
  settings: unknown[];
  exportedAt: number;
}

/**
 * Export the entire database as a single JSON-serialisable object.
 */
export async function exportAllData(): Promise<ExportedData> {
  const [trainingCards, trainingAttempts, games, evalCache, settings] =
    await Promise.all([
      db.trainingCards.toArray(),
      db.trainingAttempts.toArray(),
      db.games.toArray(),
      db.evalCache.toArray(),
      db.settings.toArray(),
    ]);

  return {
    trainingCards,
    trainingAttempts,
    games,
    evalCache,
    settings,
    exportedAt: Date.now(),
  };
}

/**
 * Restore all tables from a previously exported data blob.
 * This clears existing data before importing.
 */
export async function importAllData(data: ExportedData): Promise<void> {
  await db.transaction(
    "rw",
    [db.trainingCards, db.trainingAttempts, db.games, db.evalCache, db.settings],
    async () => {
      // Clear all tables first
      await Promise.all([
        db.trainingCards.clear(),
        db.trainingAttempts.clear(),
        db.games.clear(),
        db.evalCache.clear(),
        db.settings.clear(),
      ]);

      // Bulk-insert from the exported blob
      await Promise.all([
        db.trainingCards.bulkPut(data.trainingCards as any[]),
        db.trainingAttempts.bulkPut(data.trainingAttempts as any[]),
        db.games.bulkPut(data.games as any[]),
        db.evalCache.bulkPut(data.evalCache as any[]),
        db.settings.bulkPut(data.settings as any[]),
      ]);
    },
  );
}
