"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { Chess } from "chess.js";
import { ChessBoard } from "@/components/ChessBoard";
import { MoveList } from "@/components/MoveList";
import { EvalBar } from "@/components/EvalBar";
import { CoachPanel } from "@/components/CoachPanel";
import { evaluatePosition, suggestMoves } from "@/lib/engine";
import { buildCritique, evalToCP } from "@/lib/training/modes";
import { matchOpening, getFenIndex, getRepertoireFenIndex, getMovePathIndex } from "@/lib/openings";
import type { CritiqueResult, EngineEval } from "@/lib/types";

export default function PlayPage() {
  const [userSide, setUserSide] = useState<"w" | "b">("w");
  const [strength, setStrength] = useState(5); // 1-10
  const [fen, setFen] = useState("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  const [moveHistory, setMoveHistory] = useState<{ san: string; side: "w" | "b"; critique?: CritiqueResult }[]>([]);
  const [movePath, setMovePath] = useState<string[]>([]);
  const [currentEval, setCurrentEval] = useState<EngineEval | null>(null);
  const [critique, setCritique] = useState<CritiqueResult | null>(null);
  const [openingName, setOpeningName] = useState<string | null>(null);
  const [openingEco, setOpeningEco] = useState<string | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [gameResult, setGameResult] = useState("");
  const [thinking, setThinking] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);

  const gameRef = useRef(new Chess());
  const abortRef = useRef<AbortController | null>(null);

  // Start new game
  const startGame = useCallback(() => {
    const game = new Chess();
    gameRef.current = game;
    setFen(game.fen());
    setMoveHistory([]);
    setMovePath([]);
    setCritique(null);
    setCurrentEval(null);
    setOpeningName(null);
    setOpeningEco(null);
    setGameOver(false);
    setGameResult("");
    setGameStarted(true);

    // If user is black, coach plays white first
    if (userSide === "b") {
      setTimeout(() => makeCoachMove(game), 500);
    }
  }, [userSide]);

  // Detect opening
  const detectOpening = useCallback((path: string[], currentFen: string) => {
    const fenIndex = getFenIndex();
    const repFenIndex = getRepertoireFenIndex();
    const mpIndex = getMovePathIndex();
    const match = matchOpening(currentFen, path, fenIndex, repFenIndex, mpIndex);
    if (match.entry) {
      setOpeningName(match.entry.name);
      setOpeningEco(match.entry.eco);
    }
  }, []);

  // Coach makes a move
  const makeCoachMove = useCallback(async (game: Chess) => {
    if (game.isGameOver()) {
      checkGameOver(game);
      return;
    }

    setThinking(true);
    try {
      const candidates = await suggestMoves(game.fen(), 4);
      if (candidates.length === 0) {
        // Fallback: random legal move
        const moves = game.moves();
        if (moves.length > 0) {
          const move = moves[Math.floor(Math.random() * moves.length)];
          game.move(move);
        }
      } else {
        // Strength determines how often we pick the best move
        // strength 10 = always best, strength 1 = random among top 4
        const rand = Math.random() * 10;
        let pickIndex = 0;
        if (rand > strength) {
          pickIndex = Math.min(Math.floor(Math.random() * candidates.length), candidates.length - 1);
        }
        const chosen = candidates[pickIndex];
        try {
          game.move(chosen.moveSan);
        } catch {
          // Fallback
          const moves = game.moves();
          if (moves.length > 0) game.move(moves[0]);
        }
      }
    } catch {
      // Engine unavailable — random move
      const moves = game.moves();
      if (moves.length > 0) {
        const move = moves[Math.floor(Math.random() * moves.length)];
        game.move(move);
      }
    }
    setThinking(false);

    const history = game.history();
    const lastMove = history[history.length - 1];
    const side = game.turn() === "w" ? "b" : "w"; // side that just moved

    setFen(game.fen());
    setMoveHistory((prev) => [...prev, { san: lastMove, side }]);
    setMovePath((prev) => {
      const newPath = [...prev, lastMove];
      detectOpening(newPath, game.fen());
      return newPath;
    });

    if (game.isGameOver()) {
      checkGameOver(game);
    }
  }, [strength, detectOpening]);

  // Check game over
  const checkGameOver = (game: Chess) => {
    setGameOver(true);
    if (game.isCheckmate()) {
      const winner = game.turn() === "w" ? "Black" : "White";
      setGameResult(`Checkmate! ${winner} wins.`);
    } else if (game.isDraw()) {
      setGameResult("Draw.");
    } else if (game.isStalemate()) {
      setGameResult("Stalemate.");
    } else {
      setGameResult("Game over.");
    }
  };

  // Handle user piece drop
  const onPieceDrop = useCallback(
    (sourceSquare: string, targetSquare: string): boolean => {
      if (gameOver || thinking) return false;

      const game = gameRef.current;
      if (game.turn() !== userSide) return false;

      // Get eval before move for critique
      const fenBefore = game.fen();

      try {
        const move = game.move({ from: sourceSquare, to: targetSquare, promotion: "q" });
        if (!move) return false;

        const fenAfter = game.fen();
        setFen(fenAfter);
        setMoveHistory((prev) => [...prev, { san: move.san, side: userSide }]);
        setMovePath((prev) => {
          const newPath = [...prev, move.san];
          detectOpening(newPath, fenAfter);
          return newPath;
        });

        // Critique the move async
        critiqueUserMove(fenBefore, fenAfter, move.san);

        if (game.isGameOver()) {
          checkGameOver(game);
        } else {
          // Coach responds
          setTimeout(() => makeCoachMove(game), 300);
        }

        return true;
      } catch {
        return false;
      }
    },
    [userSide, gameOver, thinking, makeCoachMove, detectOpening],
  );

  // Critique user's move
  const critiqueUserMove = async (fenBefore: string, fenAfter: string, playedSan: string) => {
    try {
      if (abortRef.current) abortRef.current.abort();
      abortRef.current = new AbortController();

      const [evalBefore, evalAfter] = await Promise.all([
        evaluatePosition(fenBefore, { signal: abortRef.current.signal }),
        evaluatePosition(fenAfter, { signal: abortRef.current.signal }),
      ]);

      setCurrentEval(evalAfter);

      const sideMultiplier = userSide === "w" ? 1 : -1;
      const bestCp = evalToCP(evalBefore.scoreCp, evalBefore.mate) * sideMultiplier;
      const playedCp = -(evalToCP(evalAfter.scoreCp, evalAfter.mate) * sideMultiplier);

      const bestMoveSan = evalBefore.pvSan?.[0] || "...";
      const bestLine = evalBefore.pvSan?.slice(0, 6) || [];

      const result = buildCritique(playedSan, bestMoveSan, bestLine, bestCp, playedCp);
      setCritique(result);

      // Update last move in history with critique
      setMoveHistory((prev) => {
        const updated = [...prev];
        if (updated.length > 0) {
          updated[updated.length - 1] = { ...updated[updated.length - 1], critique: result };
        }
        // Find the user's last move (may not be the very last if coach already moved)
        for (let i = updated.length - 1; i >= 0; i--) {
          if (updated[i].side === userSide && !updated[i].critique) {
            updated[i] = { ...updated[i], critique: result };
            break;
          }
        }
        return updated;
      });
    } catch {
      // Eval unavailable — skip critique
      setCritique(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Play vs Coach</h1>
        {!gameStarted ? (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-coach-muted">Play as:</span>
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
            <button
              onClick={startGame}
              className="px-6 py-2 bg-coach-accent rounded-lg text-white font-medium hover:bg-coach-accent/80 transition"
            >
              Start Game
            </button>
          </div>
        ) : (
          <button
            onClick={() => { setGameStarted(false); setGameOver(false); }}
            className="px-4 py-2 bg-coach-surface rounded-lg text-sm text-coach-muted hover:text-coach-text transition"
          >
            New Game
          </button>
        )}
      </div>

      {/* Strength slider */}
      {!gameStarted && (
        <div className="flex items-center gap-4 bg-coach-surface rounded-xl p-4">
          <span className="text-sm text-coach-muted">Coach Strength:</span>
          <input
            type="range"
            min={1}
            max={10}
            value={strength}
            onChange={(e) => setStrength(Number(e.target.value))}
            className="flex-1 accent-coach-accent"
          />
          <span className="text-sm font-mono w-8 text-center">{strength}</span>
          <span className="text-xs text-coach-muted">
            {strength <= 3 ? "(Beginner)" : strength <= 6 ? "(Intermediate)" : "(Strong)"}
          </span>
        </div>
      )}

      {gameStarted && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Eval bar */}
          <div className="lg:col-span-1 flex justify-center">
            <EvalBar
              scoreCp={currentEval?.scoreCp}
              mate={currentEval?.mate}
              height={440}
            />
          </div>

          {/* Board */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <ChessBoard
              fen={fen}
              onPieceDrop={onPieceDrop}
              boardOrientation={userSide === "w" ? "white" : "black"}
              boardWidth={440}
              disabled={gameOver || thinking}
            />
            {thinking && (
              <div className="mt-2 text-sm text-coach-muted animate-pulse">Coach is thinking...</div>
            )}
            {gameOver && (
              <div className="mt-3 bg-coach-surface rounded-lg p-4 text-center">
                <p className="font-semibold">{gameResult}</p>
                <button
                  onClick={() => { setGameStarted(false); setGameOver(false); }}
                  className="mt-2 px-4 py-2 bg-coach-accent rounded-lg text-sm text-white"
                >
                  New Game
                </button>
              </div>
            )}
          </div>

          {/* Right panel */}
          <div className="lg:col-span-6 space-y-4">
            {/* Opening info */}
            {openingName && (
              <div className="bg-coach-surface rounded-xl p-3">
                <span className="text-xs text-coach-muted font-mono mr-2">{openingEco}</span>
                <span className="text-sm font-medium">{openingName}</span>
              </div>
            )}

            {/* Critique panel */}
            <CoachPanel critique={critique} loading={thinking} />

            {/* Move list */}
            <div className="bg-coach-surface rounded-xl p-4 max-h-64 overflow-y-auto">
              <h3 className="text-xs font-semibold text-coach-muted uppercase tracking-wide mb-2">Moves</h3>
              <MoveList
                moves={moveHistory}
                currentMoveIndex={moveHistory.length - 1}
                onMoveClick={() => {}}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
