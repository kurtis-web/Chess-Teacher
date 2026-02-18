import { normalizeFen } from "@/lib/chess/fen";
import type { OpeningIndexEntry, OpeningLineNode } from "@/lib/types";

export interface OpeningMatch {
  entry?: OpeningIndexEntry;
  node?: OpeningLineNode;
  matchType: "exact-path" | "fen-transposition" | "none";
  theoryAdherence: boolean;
}

/**
 * Build an index from normalized FEN -> opening entries for fast transposition lookup.
 */
export function buildFenIndex(entries: OpeningIndexEntry[]): Map<string, OpeningIndexEntry> {
  const map = new Map<string, OpeningIndexEntry>();
  for (const entry of entries) {
    const key = normalizeFen(entry.fen);
    // Keep the longest (most specific) match for each FEN
    const existing = map.get(key);
    if (!existing || entry.pgn.length > existing.pgn.length) {
      map.set(key, entry);
    }
  }
  return map;
}

/**
 * Build a FEN index from repertoire nodes.
 */
export function buildRepertoireFenIndex(nodes: OpeningLineNode[]): Map<string, OpeningLineNode> {
  const map = new Map<string, OpeningLineNode>();
  for (const node of nodes) {
    const key = normalizeFen(node.fen);
    map.set(key, node);
  }
  return map;
}

/**
 * Build a move-path index: "e4,e5,Nf3,Nc6" -> node
 */
export function buildMovePathIndex(
  nodes: OpeningLineNode[],
  getPath: (node: OpeningLineNode) => string[],
): Map<string, OpeningLineNode> {
  const map = new Map<string, OpeningLineNode>();
  for (const node of nodes) {
    const path = getPath(node);
    const key = path.join(",");
    map.set(key, node);
  }
  return map;
}

/**
 * Match a position against the opening index.
 * Priority: exact move path > FEN transposition.
 */
export function matchOpening(
  fen: string,
  movePath: string[],
  fenIndex: Map<string, OpeningIndexEntry>,
  repertoireFenIndex: Map<string, OpeningLineNode>,
  movePathIndex: Map<string, OpeningLineNode>,
): OpeningMatch {
  const normalFen = normalizeFen(fen);
  const pathKey = movePath.join(",");

  // 1. Try exact move path match in repertoire
  const pathNode = movePathIndex.get(pathKey);
  if (pathNode) {
    return {
      node: pathNode,
      entry: fenIndex.get(normalFen),
      matchType: "exact-path",
      theoryAdherence: true,
    };
  }

  // 2. Try FEN transposition match in repertoire
  const fenNode = repertoireFenIndex.get(normalFen);
  if (fenNode) {
    return {
      node: fenNode,
      entry: fenIndex.get(normalFen),
      matchType: "fen-transposition",
      theoryAdherence: false, // reached via different move order
    };
  }

  // 3. Try FEN match in general opening index
  const indexEntry = fenIndex.get(normalFen);
  if (indexEntry) {
    return {
      entry: indexEntry,
      matchType: "fen-transposition",
      theoryAdherence: false,
    };
  }

  return { matchType: "none", theoryAdherence: false };
}

/**
 * Detect the opening for a sequence of moves by walking through positions.
 * Returns the deepest match found.
 */
export function detectOpeningFromMoves(
  moves: { san: string; fen: string }[],
  fenIndex: Map<string, OpeningIndexEntry>,
): { opening: OpeningIndexEntry | null; departureMove: number } {
  let lastMatch: OpeningIndexEntry | null = null;
  let departureMove = 0;

  for (let i = 0; i < moves.length; i++) {
    const normalFen = normalizeFen(moves[i].fen);
    const match = fenIndex.get(normalFen);
    if (match) {
      lastMatch = match;
      departureMove = i + 1;
    }
  }

  return { opening: lastMatch, departureMove };
}
