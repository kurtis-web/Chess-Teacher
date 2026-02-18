import Dexie, { type Table } from "dexie";
import type { TrainingCard, TrainingAttempt, GameRecord, EngineEval } from "@/lib/types";

export class OpeningCoachDB extends Dexie {
  trainingCards!: Table<TrainingCard, string>;
  trainingAttempts!: Table<TrainingAttempt, string>;
  games!: Table<GameRecord, string>;
  evalCache!: Table<EngineEval & { key: string }, string>;
  settings!: Table<{ key: string; value: string }, string>;

  constructor() {
    super("OpeningCoachDB");
    this.version(1).stores({
      trainingCards: "id, fen, dueDate, source, eco",
      trainingAttempts: "id, cardId, timestamp",
      games: "id, importedAt, openingEco",
      evalCache: "key, fen",
      settings: "key",
    });
  }
}

export const db = new OpeningCoachDB();
