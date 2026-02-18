"use client";

import type { CritiqueLabel, CritiqueResult } from "@/lib/types";

interface OpeningInfo {
  name: string;
  eco: string;
  planBullets?: string[];
  tacticalIdeas?: string[];
}

interface CoachPanelProps {
  critique?: CritiqueResult | null;
  openingInfo?: OpeningInfo | null;
  loading?: boolean;
}

const BORDER_COLOR_MAP: Record<CritiqueLabel, string> = {
  Best: "border-coach-best",
  Good: "border-coach-good",
  Inaccuracy: "border-coach-inaccuracy",
  Mistake: "border-coach-mistake",
  Blunder: "border-coach-blunder",
};

const LABEL_BG_MAP: Record<CritiqueLabel, string> = {
  Best: "bg-coach-best/20 text-coach-best",
  Good: "bg-coach-good/20 text-coach-good",
  Inaccuracy: "bg-coach-inaccuracy/20 text-coach-inaccuracy",
  Mistake: "bg-coach-mistake/20 text-coach-mistake",
  Blunder: "bg-coach-blunder/20 text-coach-blunder",
};

function Spinner() {
  return (
    <div className="flex items-center gap-2 text-coach-muted">
      <svg
        className="animate-spin h-4 w-4"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
        />
      </svg>
      <span className="text-sm font-medium">Analyzing...</span>
    </div>
  );
}

export function CoachPanel({
  critique,
  openingInfo,
  loading = false,
}: CoachPanelProps) {
  const borderClass = critique
    ? BORDER_COLOR_MAP[critique.label]
    : "border-white/10";

  return (
    <div
      className={`bg-coach-surface rounded border-l-4 p-4 space-y-4 ${borderClass}`}
    >
      <h3 className="text-sm font-bold text-coach-accent uppercase tracking-wide">
        Coach
      </h3>

      {/* Loading state */}
      {loading && <Spinner />}

      {/* Critique section */}
      {!loading && critique && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-bold px-2 py-0.5 rounded ${LABEL_BG_MAP[critique.label]}`}
            >
              {critique.label}
            </span>
            <span className="text-coach-muted text-xs font-mono">
              {critique.deltaCp > 0 ? "+" : ""}
              {critique.deltaCp} cp
            </span>
          </div>

          <div className="text-sm text-coach-text leading-relaxed">
            <p>
              You played{" "}
              <span className="font-mono font-bold">{critique.playedMoveSan}</span>.
              {critique.label !== "Best" && (
                <>
                  {" "}
                  The best move was{" "}
                  <span className="font-mono font-bold text-coach-best">
                    {critique.bestMoveSan}
                  </span>
                  .
                </>
              )}
            </p>
          </div>

          {/* PV line */}
          {critique.bestLineSan.length > 0 && (
            <div className="text-xs text-coach-muted font-mono bg-black/20 rounded px-2 py-1.5 overflow-x-auto">
              PV: {critique.bestLineSan.join(" ")}
            </div>
          )}

          {/* Explanation */}
          <p className="text-sm text-coach-text leading-relaxed">
            {critique.explanation}
          </p>
        </div>
      )}

      {/* Opening info section */}
      {!loading && openingInfo && (
        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-coach-muted">
              {openingInfo.eco}
            </span>
            <span className="text-sm font-semibold text-coach-text">
              {openingInfo.name}
            </span>
          </div>

          {openingInfo.planBullets && openingInfo.planBullets.length > 0 && (
            <div>
              <h4 className="text-xs font-bold text-coach-muted uppercase mb-1">
                Key Plans
              </h4>
              <ul className="space-y-0.5">
                {openingInfo.planBullets.map((bullet, i) => (
                  <li
                    key={i}
                    className="text-sm text-coach-text flex items-start gap-1.5"
                  >
                    <span className="text-coach-accent mt-0.5">&#8226;</span>
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {openingInfo.tacticalIdeas && openingInfo.tacticalIdeas.length > 0 && (
            <div>
              <h4 className="text-xs font-bold text-coach-muted uppercase mb-1">
                Tactical Ideas
              </h4>
              <ul className="space-y-0.5">
                {openingInfo.tacticalIdeas.map((idea, i) => (
                  <li
                    key={i}
                    className="text-sm text-coach-text flex items-start gap-1.5"
                  >
                    <span className="text-coach-inaccuracy mt-0.5">&#9889;</span>
                    {idea}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Empty state */}
      {!loading && !critique && !openingInfo && (
        <p className="text-sm text-coach-muted italic">
          Make a move to get feedback.
        </p>
      )}
    </div>
  );
}
