import Dexie, { type Table } from "dexie";
import type { EngineEval } from "@/lib/types";

// ─── Cache key helper ───────────────────────────────────────────

/**
 * Normalise a FEN for cache keying.  We strip the half-move and full-move
 * counters so that transpositions with different move numbers hit the same
 * cache entry, then append the multiPv count.
 */
function cacheKey(fen: string, multiPv: number): string {
  // FEN has 6 space-separated fields; the last two are clock counters.
  const parts = fen.split(" ");
  const coreFen = parts.slice(0, 4).join(" ");
  return `${coreFen}|pv${multiPv}`;
}

// ─── Dexie persistence layer ────────────────────────────────────

interface EvalRow {
  key: string;
  eval: EngineEval;
}

class EvalDatabase extends Dexie {
  evals!: Table<EvalRow, string>;

  constructor() {
    super("ChessTeacherEvalCache");
    this.version(1).stores({
      evals: "key", // primary key on the composite cache key
    });
  }
}

// ─── EvalCache ──────────────────────────────────────────────────

export class EvalCache {
  /** Fast in-memory lookup. */
  private mem = new Map<string, EngineEval>();

  /** Persistent IndexedDB store (via Dexie). */
  private db: EvalDatabase;

  /** Whether Dexie is usable (may be false in SSR / non-browser). */
  private dbReady: boolean;

  constructor() {
    this.dbReady = typeof window !== "undefined";
    this.db = new EvalDatabase();
  }

  // ── get ───────────────────────────────────────────────────

  async get(
    fen: string,
    multiPv: number = 1,
  ): Promise<EngineEval | undefined> {
    const key = cacheKey(fen, multiPv);

    // 1. Check memory first.
    const memHit = this.mem.get(key);
    if (memHit) return memHit;

    // 2. Fall back to IndexedDB.
    if (this.dbReady) {
      try {
        const row = await this.db.evals.get(key);
        if (row) {
          // Promote to memory so subsequent reads are instant.
          this.mem.set(key, row.eval);
          return row.eval;
        }
      } catch {
        // IndexedDB unavailable / quota exceeded — silently ignore.
      }
    }

    return undefined;
  }

  // ── set ───────────────────────────────────────────────────

  async set(
    fen: string,
    multiPv: number,
    evalResult: EngineEval,
  ): Promise<void> {
    const key = cacheKey(fen, multiPv);

    // Always write to memory.
    this.mem.set(key, evalResult);

    // Persist to IndexedDB in the background.
    if (this.dbReady) {
      try {
        await this.db.evals.put({ key, eval: evalResult });
      } catch {
        // Quota / permissions — non-fatal.
      }
    }
  }

  // ── clear (useful for dev / testing) ──────────────────────

  async clear(): Promise<void> {
    this.mem.clear();
    if (this.dbReady) {
      try {
        await this.db.evals.clear();
      } catch {
        // no-op
      }
    }
  }
}
