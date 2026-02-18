import type { OpeningIndexEntry, OpeningLineNode } from "@/lib/types";
import openingsMajor from "@/data/openings-major.json";
import repertoire1100 from "@/data/repertoire-1100.json";
import {
  buildFenIndex,
  buildRepertoireFenIndex,
  buildMovePathIndex,
} from "./matcher";

// ─── Lazy singletons ─────────────────────────────────────────────

let _openingsIndex: OpeningIndexEntry[] | null = null;
let _fenIndex: Map<string, OpeningIndexEntry> | null = null;
let _repertoireNodes: OpeningLineNode[] | null = null;
let _repertoireFenIndex: Map<string, OpeningLineNode> | null = null;
let _movePathIndex: Map<string, OpeningLineNode> | null = null;

export function getOpeningsIndex(): OpeningIndexEntry[] {
  if (!_openingsIndex) {
    _openingsIndex = openingsMajor as OpeningIndexEntry[];
  }
  return _openingsIndex;
}

export function getFenIndex(): Map<string, OpeningIndexEntry> {
  if (!_fenIndex) {
    _fenIndex = buildFenIndex(getOpeningsIndex());
  }
  return _fenIndex;
}

export function getRepertoireNodes(): OpeningLineNode[] {
  if (!_repertoireNodes) {
    _repertoireNodes = (repertoire1100 as { nodes: OpeningLineNode[] }).nodes;
  }
  return _repertoireNodes;
}

export function getRepertoireFenIndex(): Map<string, OpeningLineNode> {
  if (!_repertoireFenIndex) {
    _repertoireFenIndex = buildRepertoireFenIndex(getRepertoireNodes());
  }
  return _repertoireFenIndex;
}

/**
 * Build a move-path for a node by walking up the parent chain.
 */
function getNodePath(node: OpeningLineNode, nodeMap: Map<string, OpeningLineNode>): string[] {
  const path: string[] = [];
  let current: OpeningLineNode | undefined = node;
  while (current && current.moveSan) {
    path.unshift(current.moveSan);
    current = current.parentId ? nodeMap.get(current.parentId) : undefined;
  }
  return path;
}

export function getMovePathIndex(): Map<string, OpeningLineNode> {
  if (!_movePathIndex) {
    const nodes = getRepertoireNodes();
    const nodeMap = new Map<string, OpeningLineNode>();
    for (const n of nodes) nodeMap.set(n.id, n);
    _movePathIndex = buildMovePathIndex(nodes, (n) => getNodePath(n, nodeMap));
  }
  return _movePathIndex;
}

/**
 * Get repertoire tree roots (nodes with no parent).
 */
export function getRepertoireRoots(): OpeningLineNode[] {
  return getRepertoireNodes().filter((n) => n.parentId === null);
}

/**
 * Get children of a node.
 */
export function getNodeChildren(nodeId: string): OpeningLineNode[] {
  const nodes = getRepertoireNodes();
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return [];
  return node.childIds.map((id) => nodes.find((n) => n.id === id)).filter(Boolean) as OpeningLineNode[];
}

/**
 * Search openings by name, ECO, or family (case-insensitive).
 */
export function searchOpenings(query: string): OpeningIndexEntry[] {
  const q = query.toLowerCase();
  return getOpeningsIndex().filter(
    (e) =>
      e.name.toLowerCase().includes(q) ||
      e.eco.toLowerCase().includes(q) ||
      e.family.toLowerCase().includes(q),
  );
}

/**
 * Get unique opening families.
 */
export function getOpeningFamilies(): { name: string; count: number; ecoPrefix: string }[] {
  const familyMap = new Map<string, { count: number; ecoPrefix: string }>();
  for (const entry of getOpeningsIndex()) {
    const existing = familyMap.get(entry.family);
    if (existing) {
      existing.count++;
    } else {
      familyMap.set(entry.family, { count: 1, ecoPrefix: entry.eco.slice(0, 1) });
    }
  }
  return Array.from(familyMap.entries()).map(([name, data]) => ({
    name,
    count: data.count,
    ecoPrefix: data.ecoPrefix,
  }));
}
