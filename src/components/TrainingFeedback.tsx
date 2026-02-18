"use client";

interface TrainingFeedbackProps {
  correct: boolean;
  explanation: string;
  recommendedMove: string;
  userMove: string;
  onNext: () => void;
}

export function TrainingFeedback({
  correct,
  explanation,
  recommendedMove,
  userMove,
  onNext,
}: TrainingFeedbackProps) {
  return (
    <div
      className={`
        bg-coach-surface rounded border-l-4 p-4 space-y-3
        ${correct ? "border-coach-best" : "border-coach-blunder"}
      `}
    >
      {/* Result header */}
      <div className="flex items-center gap-2">
        <span
          className={`
            text-xs font-bold px-2 py-0.5 rounded uppercase
            ${correct ? "bg-coach-best/20 text-coach-best" : "bg-coach-blunder/20 text-coach-blunder"}
          `}
        >
          {correct ? "Correct" : "Incorrect"}
        </span>
      </div>

      {/* Move comparison */}
      <div className="text-sm text-coach-text space-y-1">
        <p>
          Your move:{" "}
          <span
            className={`font-mono font-bold ${correct ? "text-coach-best" : "text-coach-blunder"}`}
          >
            {userMove}
          </span>
        </p>
        {!correct && (
          <p>
            Recommended:{" "}
            <span className="font-mono font-bold text-coach-best">
              {recommendedMove}
            </span>
          </p>
        )}
      </div>

      {/* Explanation */}
      <p className="text-sm text-coach-text leading-relaxed">{explanation}</p>

      {/* Next button */}
      <button
        onClick={onNext}
        className="
          px-4 py-2 rounded text-sm font-semibold transition-colors
          bg-coach-accent hover:bg-coach-accent/80 text-white
        "
      >
        Next
      </button>
    </div>
  );
}
