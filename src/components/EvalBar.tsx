"use client";

interface EvalBarProps {
  scoreCp?: number;
  mate?: number;
  height?: number;
}

/** Clamp a centipawn score to the display range and convert to a white-fill percentage. */
function cpToWhitePercent(cp: number): number {
  const clamped = Math.max(-1000, Math.min(1000, cp));
  // At 0cp = 50%, at +1000cp = 100%, at -1000cp = 0%
  return 50 + (clamped / 1000) * 50;
}

function formatScore(scoreCp?: number, mate?: number): string {
  if (mate !== undefined && mate !== null) {
    return mate > 0 ? `M${mate}` : `M${mate}`;
  }
  if (scoreCp !== undefined && scoreCp !== null) {
    const abs = Math.abs(scoreCp);
    const sign = scoreCp >= 0 ? "+" : "-";
    return `${sign}${(abs / 100).toFixed(1)}`;
  }
  return "0.0";
}

export function EvalBar({
  scoreCp,
  mate,
  height = 400,
}: EvalBarProps) {
  let whitePercent: number;

  if (mate !== undefined && mate !== null) {
    whitePercent = mate > 0 ? 100 : 0;
  } else {
    whitePercent = cpToWhitePercent(scoreCp ?? 0);
  }

  const blackPercent = 100 - whitePercent;
  const scoreText = formatScore(scoreCp, mate);

  return (
    <div
      className="relative flex flex-col rounded overflow-hidden border border-white/10"
      style={{ width: 28, height }}
    >
      {/* Black portion (top) */}
      <div
        className="bg-gray-800 transition-all duration-300 ease-out"
        style={{ height: `${blackPercent}%` }}
      />

      {/* White portion (bottom) */}
      <div
        className="bg-gray-100 transition-all duration-300 ease-out"
        style={{ height: `${whitePercent}%` }}
      />

      {/* Score label */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          className={`
            text-[10px] font-bold leading-none px-0.5
            ${whitePercent >= 50 ? "text-gray-800" : "text-gray-100"}
          `}
          style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
        >
          {scoreText}
        </span>
      </div>
    </div>
  );
}
