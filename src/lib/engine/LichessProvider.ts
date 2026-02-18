import { Chess } from "chess.js";
import type { EngineEval, EngineCandidate, EvalOptions } from "@/lib/types";
import type { EngineProvider } from "./EngineProvider";

// ─── Lichess cloud-eval response shape ──────────────────────────

interface LichessPv {
  moves: string; // space-separated UCI moves, e.g. "e2e4 e7e5 g1f3"
  cp?: number; // centipawns from side-to-move's perspective
  mate?: number; // moves-to-mate (positive = side-to-move wins)
}

interface LichessCloudEvalResponse {
  fen: string;
  knodes: number;
  depth: number;
  pvs: LichessPv[];
}

// ─── Helpers ────────────────────────────────────────────────────

/**
 * Convert an array of UCI move strings (e.g. ["e2e4", "e7e5"]) into SAN
 * notation (e.g. ["e4", "e5"]) by replaying them on a chess.js instance
 * initialised to `fen`.
 *
 * Returns as many SAN moves as it can successfully apply; stops at the
 * first illegal/unrecognised move so the caller always gets a usable
 * (potentially truncated) list.
 */
function uciToSan(fen: string, uciMoves: string[]): string[] {
  try {
    const game = new Chess(fen);
    const sanMoves: string[] = [];

    for (const uci of uciMoves) {
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci.slice(4) : undefined;

      const move = game.move({ from, to, promotion });
      if (!move) break;
      sanMoves.push(move.san);
    }

    return sanMoves;
  } catch {
    return [];
  }
}

/**
 * Build a "no data" eval to return when the API is unreachable or the
 * position is not in the cloud database.
 */
function emptyEval(fen: string, multiPv: number): EngineEval {
  return {
    fen,
    bestLineUci: [],
    pvSan: [],
    depth: 0,
    nodes: 0,
    multiPv,
    timestamp: Date.now(),
  };
}

// ─── Provider implementation ────────────────────────────────────

export class LichessProvider implements EngineProvider {
  private baseUrl: string;
  private token: string | undefined;

  constructor() {
    this.baseUrl =
      process.env.ENGINE_API_BASE_URL || "https://lichess.org";
    const rawToken = process.env.ENGINE_API_TOKEN;
    this.token = rawToken && rawToken.length > 0 ? rawToken : undefined;
  }

  // ── evaluatePosition ────────────────────────────────────────

  async evaluatePosition(
    fen: string,
    opts?: EvalOptions,
  ): Promise<EngineEval> {
    const multiPv = opts?.multiPv ?? 1;

    const url = `${this.baseUrl}/api/cloud-eval?fen=${encodeURIComponent(fen)}&multiPv=${multiPv}`;

    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }

    try {
      const res = await fetch(url, {
        method: "GET",
        headers,
        signal: opts?.signal,
      });

      if (!res.ok) {
        // 404 means the position simply isn't in the cloud DB — not an
        // error worth logging loudly.
        if (res.status !== 404) {
          console.warn(
            `[LichessProvider] cloud-eval returned ${res.status} for FEN: ${fen}`,
          );
        }
        return emptyEval(fen, multiPv);
      }

      const data: LichessCloudEvalResponse = await res.json();
      return this.parseEval(data, fen, multiPv);
    } catch (err: unknown) {
      // AbortError is expected when the caller cancels — don't log it.
      if (err instanceof DOMException && err.name === "AbortError") {
        return emptyEval(fen, multiPv);
      }
      console.warn("[LichessProvider] fetch error:", err);
      return emptyEval(fen, multiPv);
    }
  }

  // ── suggestMoves ────────────────────────────────────────────

  async suggestMoves(
    fen: string,
    k: number = 3,
  ): Promise<EngineCandidate[]> {
    const evalResult = await this.evaluatePosition(fen, { multiPv: k });

    // If we got nothing back, return an empty list.
    if (evalResult.depth === 0 && evalResult.bestLineUci.length === 0) {
      return [];
    }

    // Re-fetch with multiPv = k so that we get k separate PVs from the
    // API.  If the eval we already have was fetched with enough PVs we
    // can avoid the second call, but in the simple case we just call
    // evaluatePosition above with the right multiPv already.

    // We need the raw PVs for multiple candidates, so do a direct fetch.
    const url = `${this.baseUrl}/api/cloud-eval?fen=${encodeURIComponent(fen)}&multiPv=${k}`;
    const headers: Record<string, string> = { Accept: "application/json" };
    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }

    try {
      const res = await fetch(url, { method: "GET", headers });
      if (!res.ok) return [];

      const data: LichessCloudEvalResponse = await res.json();
      return this.parseCandidates(data, fen);
    } catch {
      return [];
    }
  }

  // ── Internal parsers ────────────────────────────────────────

  private parseEval(
    data: LichessCloudEvalResponse,
    fen: string,
    multiPv: number,
  ): EngineEval {
    const bestPv = data.pvs[0];
    if (!bestPv) return emptyEval(fen, multiPv);

    const uciMoves = bestPv.moves.split(/\s+/).filter(Boolean);
    const sanMoves = uciToSan(fen, uciMoves);

    return {
      fen,
      scoreCp: bestPv.cp,
      mate: bestPv.mate,
      bestLineUci: uciMoves,
      pvSan: sanMoves,
      depth: data.depth,
      nodes: data.knodes * 1000,
      multiPv,
      timestamp: Date.now(),
    };
  }

  private parseCandidates(
    data: LichessCloudEvalResponse,
    fen: string,
  ): EngineCandidate[] {
    return data.pvs
      .map((pv): EngineCandidate | null => {
        const uciMoves = pv.moves.split(/\s+/).filter(Boolean);
        if (uciMoves.length === 0) return null;

        const sanMoves = uciToSan(fen, uciMoves);
        if (sanMoves.length === 0) return null;

        return {
          moveUci: uciMoves[0],
          moveSan: sanMoves[0],
          scoreCp: pv.cp,
          mate: pv.mate,
          pvSan: sanMoves,
        };
      })
      .filter((c): c is EngineCandidate => c !== null);
  }
}
