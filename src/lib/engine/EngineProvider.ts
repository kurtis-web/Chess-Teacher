import type { EngineEval, EngineCandidate, EvalOptions } from "@/lib/types";

/**
 * Abstract interface for any chess engine evaluation backend.
 *
 * Implementations may call a remote API (Lichess cloud eval, Stockfish WASM,
 * etc.) but consumers only depend on this contract.
 */
export interface EngineProvider {
  /**
   * Return a full evaluation for the position described by `fen`.
   *
   * @param fen  - Standard FEN string.
   * @param opts - Optional depth / multiPv / abort signal.
   */
  evaluatePosition(fen: string, opts?: EvalOptions): Promise<EngineEval>;

  /**
   * Return the top-k candidate moves for the position described by `fen`,
   * ordered by engine preference (best first).
   *
   * @param fen - Standard FEN string.
   * @param k   - How many candidates to return (default implementation-specific).
   */
  suggestMoves(fen: string, k?: number): Promise<EngineCandidate[]>;
}
