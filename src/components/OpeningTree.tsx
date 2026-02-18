"use client";

import { useState, useCallback } from "react";
import type { OpeningLineNode } from "@/lib/types";

interface OpeningTreeProps {
  nodes: OpeningLineNode[];
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
}

/** Build a lookup map from id -> node for efficient access. */
function buildNodeMap(
  nodes: OpeningLineNode[],
): Map<string, OpeningLineNode> {
  const map = new Map<string, OpeningLineNode>();
  for (const node of nodes) {
    map.set(node.id, node);
  }
  return map;
}

/** Get root nodes (those with no parent). */
function getRootNodes(nodes: OpeningLineNode[]): OpeningLineNode[] {
  return nodes.filter((n) => n.parentId === null);
}

interface TreeNodeItemProps {
  node: OpeningLineNode;
  nodeMap: Map<string, OpeningLineNode>;
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
  depth: number;
}

function TreeNodeItem({
  node,
  nodeMap,
  selectedNodeId,
  onSelectNode,
  depth,
}: TreeNodeItemProps) {
  const [expanded, setExpanded] = useState(node.isMainline);
  const hasChildren = node.childIds.length > 0;
  const isSelected = node.id === selectedNodeId;

  const handleToggle = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  const handleSelect = useCallback(() => {
    onSelectNode(node.id);
  }, [node.id, onSelectNode]);

  const moveLabel =
    node.sideToMove === "b"
      ? `${node.moveNumber}. ${node.moveSan}`
      : `${node.moveNumber}... ${node.moveSan}`;

  return (
    <div>
      <div
        className="flex items-center gap-1 group"
        style={{ paddingLeft: depth * 16 }}
      >
        {/* Expand/collapse toggle */}
        {hasChildren ? (
          <button
            onClick={handleToggle}
            className="w-4 h-4 flex items-center justify-center text-coach-muted hover:text-coach-text transition-colors flex-shrink-0"
            aria-label={expanded ? "Collapse" : "Expand"}
          >
            <svg
              className={`w-3 h-3 transition-transform ${expanded ? "rotate-90" : ""}`}
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        ) : (
          <span className="w-4 flex-shrink-0" />
        )}

        {/* Move button */}
        <button
          onClick={handleSelect}
          className={`
            flex items-center gap-2 px-2 py-1 rounded text-sm transition-colors w-full text-left
            ${
              isSelected
                ? "bg-coach-accent/20 text-coach-accent font-bold"
                : "text-coach-text hover:bg-white/5 group-hover:bg-white/5"
            }
          `}
        >
          <span className="font-mono flex-shrink-0">{moveLabel}</span>
          <span className="text-coach-muted text-xs flex-shrink-0">
            {node.eco}
          </span>
          <span className="text-coach-muted text-xs truncate">
            {node.openingName}
          </span>
          {node.isMainline && (
            <span className="text-[10px] text-coach-best/60 uppercase tracking-wider flex-shrink-0">
              main
            </span>
          )}
        </button>
      </div>

      {/* Children */}
      {expanded &&
        hasChildren &&
        node.childIds.map((childId) => {
          const child = nodeMap.get(childId);
          if (!child) return null;
          return (
            <TreeNodeItem
              key={childId}
              node={child}
              nodeMap={nodeMap}
              selectedNodeId={selectedNodeId}
              onSelectNode={onSelectNode}
              depth={depth + 1}
            />
          );
        })}
    </div>
  );
}

export function OpeningTree({
  nodes,
  selectedNodeId,
  onSelectNode,
}: OpeningTreeProps) {
  const nodeMap = buildNodeMap(nodes);
  const roots = getRootNodes(nodes);

  return (
    <div className="bg-coach-surface rounded p-3 max-h-[600px] overflow-y-auto">
      <h3 className="text-sm font-semibold text-coach-muted mb-2 uppercase tracking-wide">
        Opening Tree
      </h3>

      {roots.length === 0 && (
        <p className="text-coach-muted text-sm italic">
          No opening lines loaded.
        </p>
      )}

      <div className="space-y-0.5">
        {roots.map((root) => (
          <TreeNodeItem
            key={root.id}
            node={root}
            nodeMap={nodeMap}
            selectedNodeId={selectedNodeId}
            onSelectNode={onSelectNode}
            depth={0}
          />
        ))}
      </div>
    </div>
  );
}
