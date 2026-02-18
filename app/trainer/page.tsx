"use client";

import { useState, useEffect, useCallback, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Chess } from "chess.js";
import { ChessBoard } from "@/components/ChessBoard";
import { MoveList } from "@/components/MoveList";
import { CoachPanel } from "@/components/CoachPanel";
import { TrainingFeedback } from "@/components/TrainingFeedback";
import {
  getRepertoireNodes,
  getRepertoireRoots,
  getNodeChildren,
} from "@/lib/openings";
import {
  checkGuidedMove,
  getGuidedHint,
  computeGrade,
} from "@/lib/training";
import { gradeCard, sortByPriority } from "@/lib/training/scheduler";
import { getCardsDue, upsertCard, saveAttempt } from "@/lib/storage";
import type { OpeningLineNode, TrainingCard, TrainingMode } from "@/lib/types";

export default function TrainerPage() {
  return (
    <Suspense fallback={<div className="p-8 text-coach-muted">Loading trainer...</div>}>
      <TrainerContent />
    </Suspense>
  );
}

function TrainerContent() {
  const searchParams = useSearchParams();
  const ecoFilter = searchParams.get("eco");

  const [mode, setMode] = useState<TrainingMode>("guided");
  const [userSide, setUserSide] = useState<"w" | "b">("w");
  const [currentNode, setCurrentNode] = useState<OpeningLineNode | null>(null);
  const [fen, setFen] = useState("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  const [moveHistory, setMoveHistory] = useState<{ san: string; side: "w" | "b" }[]>([]);
  const [movePath, setMovePath] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ correct: boolean; explanation: string; recommendedMove: string; userMove: string } | null>(null);
  const [hintVisible, setHintVisible] = useState(false);
  const [lineComplete, setLineComplete] = useState(false);
  const [availableLines, setAvailableLines] = useState<OpeningLineNode[]>([]);
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);

  // Drill mode state
  const [drillCards, setDrillCards] = useState<TrainingCard[]>([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [drillStartTime, setDrillStartTime] = useState(0);

  const gameRef = useRef(new Chess());

  // Load available lines
  useEffect(() => {
    const roots = getRepertoireRoots();
    let lines = roots;
    if (ecoFilter) {
      const allNodes = getRepertoireNodes();
      lines = allNodes.filter((n) => n.eco.startsWith(ecoFilter));
      if (lines.length === 0) lines = roots;
    }
    setAvailableLines(lines);
    if (lines.length > 0 && !selectedLineId) {
      setSelectedLineId(lines[0].id);
    }
  }, [ecoFilter, selectedLineId]);

  // Load drills for drill mode
  useEffect(() => {
    if (mode === "drill") {
      loadDrills();
    }
  }, [mode]);

  async function loadDrills() {
    const due = await getCardsDue(Date.now());
    const sorted = sortByPriority(due);
    setDrillCards(sorted);
    setCurrentCardIndex(0);
    if (sorted.length > 0) {
      setFen(sorted[0].fen);
      setDrillStartTime(Date.now());
    }
  }

  // Start a training line
  const startLine = useCallback((node: OpeningLineNode) => {
    const game = new Chess();
    gameRef.current = game;
    setFen(game.fen());
    setMoveHistory([]);
    setMovePath([]);
    setCurrentNode(node);
    setFeedback(null);
    setHintVisible(false);
    setLineComplete(false);

    // If training as black, play white's first move automatically
    if (userSide === "b" && node.moveSan) {
      const children = getNodeChildren(node.id);
      if (children.length > 0) {
        // Play the root move (white's move)
        try {
          game.move(node.moveSan);
          setFen(game.fen());
          setMoveHistory([{ san: node.moveSan, side: "w" }]);
          setMovePath([node.moveSan]);
          setCurrentNode(children[0]);
        } catch {
          // fallback
        }
      }
    }
  }, [userSide]);

  // Start selected line when it changes
  useEffect(() => {
    if (selectedLineId && mode !== "drill") {
      const allNodes = getRepertoireNodes();
      const node = allNodes.find((n) => n.id === selectedLineId);
      if (node) startLine(node);
    }
  }, [selectedLineId, startLine, mode]);

  // Handle piece drop
  const onPieceDrop = useCallback(
    (sourceSquare: string, targetSquare: string): boolean => {
      if (lineComplete) return false;

      const game = gameRef.current;
      const turn = game.turn();

      // In drill mode
      if (mode === "drill" && drillCards.length > 0) {
        const card = drillCards[currentCardIndex];
        if (!card) return false;

        try {
          const move = game.move({ from: sourceSquare, to: targetSquare, promotion: "q" });
          if (!move) return false;
          setFen(game.fen());

          const correct = move.san === card.correctMoveSan;
          const timeMs = Date.now() - drillStartTime;
          const grade = computeGrade(correct, hintVisible, timeMs);

          // Save attempt
          saveAttempt({
            id: `attempt-${Date.now()}`,
            cardId: card.id,
            timestamp: Date.now(),
            correct,
            movePlayed: move.san,
            hintUsed: hintVisible,
            timeMs,
            grade,
          });

          // Update card with SM-2
          const updated = gradeCard(card, grade);
          upsertCard(updated);

          setFeedback({
            correct,
            explanation: card.explanation,
            recommendedMove: card.correctMoveSan,
            userMove: move.san,
          });

          return true;
        } catch {
          return false;
        }
      }

      // Guided/Quiz mode
      if (!currentNode) return false;

      // Only allow moves on the user's turn
      if (turn !== userSide) return false;

      try {
        const move = game.move({ from: sourceSquare, to: targetSquare, promotion: "q" });
        if (!move) return false;

        setFen(game.fen());
        setMoveHistory((prev) => [...prev, { san: move.san, side: turn }]);
        setMovePath((prev) => [...prev, move.san]);

        // Check the move
        const result = checkGuidedMove(currentNode, move.san);
        setFeedback({
          correct: result.correct,
          explanation: result.feedback,
          recommendedMove: currentNode.recommendedMoves[0] || "",
          userMove: move.san,
        });

        if (result.correct) {
          // Find next node
          const children = getNodeChildren(currentNode.id);
          const nextNode = children.find((c) => c.moveSan === move.san) || children[0];

          if (nextNode) {
            // Play opponent's response automatically
            setTimeout(() => {
              if (nextNode.recommendedMoves.length > 0) {
                const opponentChildren = getNodeChildren(nextNode.id);
                if (opponentChildren.length > 0) {
                  const opMove = opponentChildren[0].moveSan;
                  try {
                    gameRef.current.move(opMove);
                    setFen(gameRef.current.fen());
                    setMoveHistory((prev) => [
                      ...prev,
                      { san: opMove, side: turn === "w" ? "b" : "w" },
                    ]);
                    setMovePath((prev) => [...prev, opMove]);
                    setCurrentNode(opponentChildren[0]);
                  } catch {
                    setCurrentNode(nextNode);
                  }
                } else {
                  setCurrentNode(nextNode);
                }
              } else {
                setLineComplete(true);
              }
              setFeedback(null);
            }, 500);
          } else {
            setLineComplete(true);
          }
        } else {
          // Wrong move — undo after showing feedback
          setTimeout(() => {
            game.undo();
            setFen(game.fen());
            setMoveHistory((prev) => prev.slice(0, -1));
            setMovePath((prev) => prev.slice(0, -1));
          }, 2000);
        }

        return true;
      } catch {
        return false;
      }
    },
    [currentNode, userSide, mode, drillCards, currentCardIndex, hintVisible, drillStartTime, lineComplete],
  );

  // Next drill card
  const nextDrill = () => {
    const nextIdx = currentCardIndex + 1;
    if (nextIdx < drillCards.length) {
      setCurrentCardIndex(nextIdx);
      const card = drillCards[nextIdx];
      const game = new Chess(card.fen);
      gameRef.current = game;
      setFen(card.fen);
      setFeedback(null);
      setHintVisible(false);
      setDrillStartTime(Date.now());
    } else {
      setFeedback(null);
      // All drills complete
    }
  };

  const hint = currentNode ? getGuidedHint(currentNode) : "";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Trainer</h1>
        <div className="flex gap-2">
          {(["guided", "quiz", "drill"] as TrainingMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                mode === m
                  ? "bg-coach-accent text-white"
                  : "bg-coach-surface text-coach-muted hover:text-coach-text"
              }`}
            >
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Side selector */}
      <div className="flex items-center gap-4">
        <span className="text-sm text-coach-muted">Train as:</span>
        <button
          onClick={() => setUserSide("w")}
          className={`px-3 py-1 rounded text-sm ${userSide === "w" ? "bg-white text-black" : "bg-coach-surface text-coach-muted"}`}
        >
          White
        </button>
        <button
          onClick={() => setUserSide("b")}
          className={`px-3 py-1 rounded text-sm ${userSide === "b" ? "bg-gray-800 text-white border border-gray-600" : "bg-coach-surface text-coach-muted"}`}
        >
          Black
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Line selector (left) */}
        {mode !== "drill" && (
          <div className="lg:col-span-3 bg-coach-surface rounded-xl p-4 max-h-[600px] overflow-y-auto">
            <h3 className="text-sm font-semibold mb-2 text-coach-muted uppercase tracking-wide">Lines</h3>
            <div className="space-y-1">
              {availableLines.map((line) => (
                <button
                  key={line.id}
                  onClick={() => setSelectedLineId(line.id)}
                  className={`w-full text-left px-3 py-2 rounded text-sm transition ${
                    selectedLineId === line.id
                      ? "bg-coach-accent/20 text-coach-accent"
                      : "hover:bg-coach-bg/50 text-coach-text"
                  }`}
                >
                  <span className="font-mono text-xs text-coach-muted mr-2">{line.eco}</span>
                  {line.openingName}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Board (center) */}
        <div className={`${mode === "drill" ? "lg:col-span-6" : "lg:col-span-5"} flex flex-col items-center`}>
          <ChessBoard
            fen={fen}
            onPieceDrop={onPieceDrop}
            boardOrientation={userSide === "w" ? "white" : "black"}
            boardWidth={440}
          />

          {mode === "guided" && !hintVisible && currentNode && (
            <button
              onClick={() => setHintVisible(true)}
              className="mt-3 px-4 py-2 bg-coach-surface rounded-lg text-sm text-coach-muted hover:text-coach-text transition"
            >
              Show Hint
            </button>
          )}

          {hintVisible && hint && (
            <div className="mt-3 bg-coach-surface rounded-lg p-3 text-sm text-coach-muted max-w-md">
              {hint}
            </div>
          )}

          {lineComplete && (
            <div className="mt-3 bg-coach-best/20 border border-coach-best rounded-lg p-4 text-center">
              <p className="font-semibold">Line Complete!</p>
              <button
                onClick={() => selectedLineId && startLine(availableLines.find((l) => l.id === selectedLineId)!)}
                className="mt-2 px-4 py-2 bg-coach-accent rounded-lg text-sm text-white"
              >
                Repeat
              </button>
            </div>
          )}
        </div>

        {/* Right panel */}
        <div className="lg:col-span-4 space-y-4">
          {/* Opening info */}
          {currentNode && (
            <CoachPanel
              openingInfo={{
                name: currentNode.openingName,
                eco: currentNode.eco,
                planBullets: currentNode.planBullets,
                tacticalIdeas: currentNode.tacticalIdeas,
              }}
            />
          )}

          {/* Move list */}
          <div className="bg-coach-surface rounded-xl p-4 max-h-48 overflow-y-auto">
            <h3 className="text-xs font-semibold text-coach-muted uppercase tracking-wide mb-2">Moves</h3>
            <MoveList
              moves={moveHistory.map((m) => ({ san: m.san, side: m.side }))}
              currentMoveIndex={moveHistory.length - 1}
              onMoveClick={() => {}}
            />
          </div>

          {/* Feedback */}
          {feedback && (
            <TrainingFeedback
              correct={feedback.correct}
              explanation={feedback.explanation}
              recommendedMove={feedback.recommendedMove}
              userMove={feedback.userMove}
              onNext={mode === "drill" ? nextDrill : () => setFeedback(null)}
            />
          )}

          {/* Drill status */}
          {mode === "drill" && (
            <div className="bg-coach-surface rounded-xl p-4">
              <h3 className="text-xs font-semibold text-coach-muted uppercase tracking-wide mb-2">Drill Progress</h3>
              {drillCards.length === 0 ? (
                <p className="text-sm text-coach-muted">No drills due. Train some openings first!</p>
              ) : (
                <p className="text-sm">
                  Card {currentCardIndex + 1} of {drillCards.length}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
