"use client";

import type { CritiqueLabel } from "@/lib/types";

interface Move {
  san: string;
  side: "w" | "b";
  critique?: { label: CritiqueLabel };
}

interface MoveListProps {
  moves: Move[];
  currentMoveIndex: number;
  onMoveClick: (index: number) => void;
}

const CRITIQUE_COLOR_MAP: Record<CritiqueLabel, string> = {
  Best: "text-coach-best",
  Good: "text-coach-good",
  Inaccuracy: "text-coach-inaccuracy",
  Mistake: "text-coach-mistake",
  Blunder: "text-coach-blunder",
};

export function MoveList({
  moves,
  currentMoveIndex,
  onMoveClick,
}: MoveListProps) {
  // Group moves into pairs (white + black) for standard notation display
  const movePairs: { moveNumber: number; white: Move | null; black: Move | null; whiteIdx: number; blackIdx: number }[] = [];

  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];
    if (move.side === "w") {
      movePairs.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: move,
        black: null,
        whiteIdx: i,
        blackIdx: i + 1,
      });
    } else if (movePairs.length > 0 && movePairs[movePairs.length - 1].black === null) {
      movePairs[movePairs.length - 1].black = move;
    } else {
      // Black move without a preceding white move (edge case)
      movePairs.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: null,
        black: move,
        whiteIdx: -1,
        blackIdx: i,
      });
    }
  }

  return (
    <div className="bg-coach-surface rounded p-3 max-h-96 overflow-y-auto">
      <h3 className="text-sm font-semibold text-coach-muted mb-2 uppercase tracking-wide">
        Moves
      </h3>

      {moves.length === 0 && (
        <p className="text-coach-muted text-sm italic">No moves yet.</p>
      )}

      <div className="space-y-0.5">
        {movePairs.map((pair) => (
          <div key={pair.moveNumber} className="flex items-center text-sm">
            <span className="w-8 text-coach-muted text-right mr-2 flex-shrink-0 font-mono">
              {pair.moveNumber}.
            </span>

            {pair.white && (
              <button
                onClick={() => onMoveClick(pair.whiteIdx)}
                className={`
                  px-1.5 py-0.5 rounded font-mono transition-colors mr-1 min-w-[3rem] text-left
                  ${pair.whiteIdx === currentMoveIndex ? "bg-coach-accent/30 text-coach-text font-bold" : "hover:bg-white/10"}
                  ${pair.white.critique ? CRITIQUE_COLOR_MAP[pair.white.critique.label] : "text-coach-text"}
                `}
              >
                {pair.white.san}
              </button>
            )}

            {!pair.white && <span className="px-1.5 py-0.5 mr-1 min-w-[3rem]" />}

            {pair.black && (
              <button
                onClick={() => onMoveClick(pair.blackIdx)}
                className={`
                  px-1.5 py-0.5 rounded font-mono transition-colors min-w-[3rem] text-left
                  ${pair.blackIdx === currentMoveIndex ? "bg-coach-accent/30 text-coach-text font-bold" : "hover:bg-white/10"}
                  ${pair.black.critique ? CRITIQUE_COLOR_MAP[pair.black.critique.label] : "text-coach-text"}
                `}
              >
                {pair.black.san}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
