import type { EngineEval, EngineCandidate, EvalOptions } from "@/lib/types";
import type { EngineProvider } from "./EngineProvider";
import { LichessProvider } from "./LichessProvider";
import { EvalCache } from "./EvalCache";
import { EvalQueue } from "./EvalQueue";

// ─── Singleton instances ────────────────────────────────────────

let provider: EngineProvider | null = null;
let cache: EvalCache | null = null;
let queue: EvalQueue | null = null;

function ensureInitialised(): {
  provider: EngineProvider;
  cache: EvalCache;
  queue: EvalQueue;
} {
  if (!provider) {
    provider = new LichessProvider();
  }
  if (!cache) {
    cache = new EvalCache();
  }
  if (!queue) {
    queue = new EvalQueue(provider);
  }
  return { provider, cache, queue };
}

// ─── Public API ─────────────────────────────────────────────────

/**
 * Returns the underlying EngineProvider singleton.
 * Useful when callers need direct access (e.g. for `suggestMoves`).
 */
export function getEngine(): EngineProvider {
  return ensureInitialised().provider;
}

/**
 * Evaluate a position, checking the cache first and falling back to the
 * concurrency-limited queue.
 *
 * The result is written back into the cache for future lookups.
 */
export async function evaluatePosition(
  fen: string,
  opts?: EvalOptions,
): Promise<EngineEval> {
  const { cache: c, queue: q } = ensureInitialised();
  const multiPv = opts?.multiPv ?? 1;

  // 1. Cache hit?
  const cached = await c.get(fen, multiPv);
  if (cached) return cached;

  // 2. Go through the queue (debounced + concurrency-limited).
  const result = await q.enqueue(fen, opts);

  // 3. Store for next time.
  await c.set(fen, multiPv, result);

  return result;
}

/**
 * Suggest the top-k candidate moves for a position.
 *
 * This bypasses the queue/cache and calls the provider directly because
 * `suggestMoves` already returns a lightweight list and the multiPv
 * cache key may differ from a normal evaluation.
 */
export async function suggestMoves(
  fen: string,
  k?: number,
): Promise<EngineCandidate[]> {
  const { provider: p } = ensureInitialised();
  return p.suggestMoves(fen, k);
}

// Re-export types and classes for convenience.
export type { EngineProvider } from "./EngineProvider";
export { LichessProvider } from "./LichessProvider";
export { EvalCache } from "./EvalCache";
export { EvalQueue } from "./EvalQueue";
