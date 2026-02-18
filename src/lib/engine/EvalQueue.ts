import type { EngineEval, EvalOptions } from "@/lib/types";
import type { EngineProvider } from "./EngineProvider";

// ─── Types ──────────────────────────────────────────────────────

interface QueueEntry {
  fen: string;
  opts: EvalOptions;
  resolve: (val: EngineEval) => void;
  reject: (err: unknown) => void;
  controller: AbortController;
}

// ─── EvalQueue ──────────────────────────────────────────────────

/**
 * Concurrency-limited, debounced request queue for engine evaluations.
 *
 * - At most `concurrency` requests run in parallel (default 2).
 * - Incoming requests are debounced by `debounceMs` (default 300 ms) so
 *   that rapid-fire position changes (e.g. arrow-key navigation) only
 *   trigger a single API call for the final position.
 * - Every enqueued request gets its own AbortController so callers can
 *   cancel individual evaluations.
 */
export class EvalQueue {
  private provider: EngineProvider;
  private concurrency: number;
  private debounceMs: number;

  /** Pending (not-yet-started) entries. */
  private queue: QueueEntry[] = [];

  /** Number of requests currently in-flight. */
  private running = 0;

  /** Debounce timer handle for the most recent enqueue call. */
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    provider: EngineProvider,
    concurrency: number = 2,
    debounceMs: number = 300,
  ) {
    this.provider = provider;
    this.concurrency = concurrency;
    this.debounceMs = debounceMs;
  }

  // ── enqueue ───────────────────────────────────────────────

  /**
   * Add a position evaluation to the queue.
   *
   * Returns a promise that resolves with the engine eval once the request
   * completes.  The caller can cancel by aborting the returned
   * AbortController (accessible via `opts.signal` if the caller creates
   * one, or the internal one created here).
   */
  enqueue(fen: string, opts?: EvalOptions): Promise<EngineEval> {
    // If the caller supplied an external signal that is already aborted,
    // reject immediately.
    if (opts?.signal?.aborted) {
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    }

    return new Promise<EngineEval>((resolve, reject) => {
      const controller = new AbortController();

      // If the caller supplied an external signal, forward its abort to
      // our internal controller.
      if (opts?.signal) {
        opts.signal.addEventListener(
          "abort",
          () => controller.abort(),
          { once: true },
        );
      }

      const entry: QueueEntry = {
        fen,
        opts: { ...opts, signal: controller.signal },
        resolve,
        reject,
        controller,
      };

      this.queue.push(entry);

      // Debounce: reset the flush timer every time a new entry arrives.
      if (this.debounceTimer !== null) {
        clearTimeout(this.debounceTimer);
      }
      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null;
        this.flush();
      }, this.debounceMs);
    });
  }

  // ── cancelAll ─────────────────────────────────────────────

  /**
   * Cancel every pending and in-flight request.  Useful when the user
   * navigates away from the analysis view.
   */
  cancelAll(): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    for (const entry of this.queue) {
      entry.controller.abort();
      entry.reject(new DOMException("Aborted", "AbortError"));
    }
    this.queue = [];
  }

  // ── Internal scheduling ───────────────────────────────────

  private flush(): void {
    while (this.running < this.concurrency && this.queue.length > 0) {
      const entry = this.queue.shift()!;
      this.run(entry);
    }
  }

  private async run(entry: QueueEntry): Promise<void> {
    this.running++;

    try {
      if (entry.controller.signal.aborted) {
        entry.reject(new DOMException("Aborted", "AbortError"));
        return;
      }

      const result = await this.provider.evaluatePosition(
        entry.fen,
        entry.opts,
      );
      entry.resolve(result);
    } catch (err: unknown) {
      entry.reject(err);
    } finally {
      this.running--;
      // Kick off the next item in the queue (if any).
      this.flush();
    }
  }
}
