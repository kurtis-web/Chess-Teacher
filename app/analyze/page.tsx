"use client";

import { useState, useCallback } from "react";
import { Chess } from "chess.js";
import { ChessBoard } from "@/components/ChessBoard";
import { MoveList } from "@/components/MoveList";
import { EvalBar } from "@/components/EvalBar";
import { CoachPanel } from "@/components/CoachPanel";
import { parsePgn, generateAnnotatedPgn } from "@/lib/chess/pgn";
import type { ParsedGame } from "@/lib/chess/pgn";
import { analyzeGame, createDrillsFromAnalysis } from "@/lib/analysis";
import type { AnalysisResult } from "@/lib/analysis";
import { evaluatePosition } from "@/lib/engine";
import { saveGame } from "@/lib/storage/games";
import { upsertCard } from "@/lib/storage/cards";
import type { KeyMoment, CritiqueResult } from "@/lib/types";

export default function AnalyzePage() {
  const [pgnInput, setPgnInput] = useState("");
  const [parsedGames, setParsedGames] = useState<ParsedGame[]>([]);
  const [selectedGame, setSelectedGame] = useState<ParsedGame | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [currentMoveIndex, setCurrentMoveIndex] = useState(-1);
  const [boardFen, setBoardFen] = useState("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  const [currentCritique, setCurrentCritique] = useState<CritiqueResult | null>(null);
  const [drillsCreated, setDrillsCreated] = useState(false);

  // Parse PGN
  const handleParse = () => {
    const games = parsePgn(pgnInput);
    setParsedGames(games);
    if (games.length === 1) {
      setSelectedGame(games[0]);
    }
  };

  // Handle file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setPgnInput(text);
      const games = parsePgn(text);
      setParsedGames(games);
      if (games.length === 1) {
        setSelectedGame(games[0]);
      }
    };
    reader.readAsText(file);
  };

  // Analyze selected game
  const handleAnalyze = async () => {
    if (!selectedGame) return;
    setAnalyzing(true);
    setProgress(0);

    const evalFn = async (fen: string) => {
      try {
        return await evaluatePosition(fen);
      } catch {
        return null;
      }
    };

    try {
      const result = await analyzeGame(selectedGame, evalFn, criticalOnly, (pct) => {
        setProgress(pct);
      });
      setAnalysis(result);

      // Save game record
      await saveGame({
        id: `game-${Date.now()}`,
        pgn: selectedGame.pgn,
        white: selectedGame.headers["White"] || "Unknown",
        black: selectedGame.headers["Black"] || "Unknown",
        result: selectedGame.result,
        date: selectedGame.headers["Date"],
        event: selectedGame.headers["Event"],
        openingName: result.openingName || undefined,
        openingEco: result.openingEco || undefined,
        theoryDepartureMove: result.theoryDepartureMove,
        openingAccuracy: result.openingAccuracy,
        importedAt: Date.now(),
        analyzed: true,
      });
    } catch {
      // Analysis failed
    }

    setAnalyzing(false);
  };

  // Navigate moves
  const goToMove = (index: number) => {
    if (!selectedGame) return;
    setCurrentMoveIndex(index);
    if (index < 0) {
      setBoardFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
      setCurrentCritique(null);
    } else if (index < selectedGame.moves.length) {
      setBoardFen(selectedGame.moves[index].fen);
      if (analysis) {
        setCurrentCritique(analysis.moveAnalyses[index]?.critique || null);
      }
    }
  };

  // Export annotated PGN
  const exportAnnotated = () => {
    if (!analysis || !selectedGame) return;
    const annotated = generateAnnotatedPgn(
      selectedGame.headers,
      analysis.annotatedMoves,
      selectedGame.result,
    );
    const blob = new Blob([annotated], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "analyzed-game.pgn";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Create drills from key moments
  const createDrills = async () => {
    if (!analysis || !selectedGame) return;
    const cards = createDrillsFromAnalysis(analysis.keyMoments, selectedGame);
    for (const card of cards) {
      await upsertCard(card);
    }
    setDrillsCreated(true);
  };

  const critiqueColor = (label: string) => {
    switch (label) {
      case "Best": return "text-coach-best";
      case "Good": return "text-coach-good";
      case "Inaccuracy": return "text-coach-inaccuracy";
      case "Mistake": return "text-coach-mistake";
      case "Blunder": return "text-coach-blunder";
      default: return "text-coach-text";
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Import & Analyze</h1>

      {/* Input */}
      {!selectedGame && (
        <div className="space-y-4">
          <div className="bg-coach-surface rounded-xl p-4">
            <label className="block text-sm text-coach-muted mb-2">Paste PGN:</label>
            <textarea
              value={pgnInput}
              onChange={(e) => setPgnInput(e.target.value)}
              placeholder="Paste your PGN here..."
              className="w-full h-40 bg-coach-bg rounded-lg p-3 text-sm font-mono text-coach-text border border-gray-700 focus:border-coach-accent focus:outline-none resize-none"
            />
            <div className="flex items-center gap-4 mt-3">
              <button
                onClick={handleParse}
                className="px-4 py-2 bg-coach-accent rounded-lg text-white text-sm font-medium hover:bg-coach-accent/80"
              >
                Parse PGN
              </button>
              <span className="text-coach-muted text-sm">or</span>
              <label className="px-4 py-2 bg-coach-surface border border-gray-700 rounded-lg text-sm text-coach-muted hover:text-coach-text cursor-pointer">
                Upload .pgn
                <input type="file" accept=".pgn" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
          </div>

          {/* Game selector */}
          {parsedGames.length > 1 && (
            <div className="bg-coach-surface rounded-xl p-4">
              <h3 className="text-sm font-semibold mb-2">Select a game:</h3>
              <div className="space-y-1">
                {parsedGames.map((g, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedGame(g)}
                    className="w-full text-left px-3 py-2 rounded hover:bg-coach-bg/50 text-sm"
                  >
                    {g.headers["White"] || "?"} vs {g.headers["Black"] || "?"} — {g.result}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Analysis view */}
      {selectedGame && (
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between bg-coach-surface rounded-xl p-4">
            <div>
              <span className="font-medium">{selectedGame.headers["White"] || "?"}</span>
              <span className="text-coach-muted mx-2">vs</span>
              <span className="font-medium">{selectedGame.headers["Black"] || "?"}</span>
              <span className="text-coach-muted ml-2">{selectedGame.result}</span>
            </div>
            <div className="flex gap-2">
              {!analysis && (
                <>
                  <label className="flex items-center gap-2 text-sm text-coach-muted">
                    <input
                      type="checkbox"
                      checked={criticalOnly}
                      onChange={(e) => setCriticalOnly(e.target.checked)}
                      className="accent-coach-accent"
                    />
                    Critical only
                  </label>
                  <button
                    onClick={handleAnalyze}
                    disabled={analyzing}
                    className="px-4 py-2 bg-coach-accent rounded-lg text-white text-sm font-medium hover:bg-coach-accent/80 disabled:opacity-50"
                  >
                    {analyzing ? `Analyzing... ${progress}%` : "Analyze"}
                  </button>
                </>
              )}
              <button
                onClick={() => { setSelectedGame(null); setAnalysis(null); setDrillsCreated(false); }}
                className="px-3 py-2 bg-coach-surface border border-gray-700 rounded-lg text-sm text-coach-muted"
              >
                Back
              </button>
            </div>
          </div>

          {/* Analysis summary */}
          {analysis && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-coach-surface rounded-lg p-4 text-center">
                <div className="text-lg font-bold">{analysis.openingName || "Unknown"}</div>
                <div className="text-xs text-coach-muted">{analysis.openingEco || ""} Opening</div>
              </div>
              <div className="bg-coach-surface rounded-lg p-4 text-center">
                <div className="text-2xl font-bold">{analysis.openingAccuracy}%</div>
                <div className="text-xs text-coach-muted">Opening Accuracy</div>
              </div>
              <div className="bg-coach-surface rounded-lg p-4 text-center">
                <div className="text-2xl font-bold">{analysis.theoryDepartureMove}</div>
                <div className="text-xs text-coach-muted">Left Book at Move</div>
              </div>
              <div className="bg-coach-surface rounded-lg p-4 text-center">
                <div className="text-2xl font-bold">{analysis.keyMoments.length}</div>
                <div className="text-xs text-coach-muted">Key Moments</div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Eval bar */}
            <div className="lg:col-span-1 flex justify-center">
              <EvalBar
                scoreCp={analysis?.moveAnalyses[currentMoveIndex]?.evalAfter?.scoreCp}
                mate={analysis?.moveAnalyses[currentMoveIndex]?.evalAfter?.mate}
                height={440}
              />
            </div>

            {/* Board */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <ChessBoard fen={boardFen} onPieceDrop={() => false} boardWidth={440} disabled />
              {/* Nav buttons */}
              <div className="flex gap-2 mt-3">
                <button onClick={() => goToMove(-1)} className="px-3 py-1 bg-coach-surface rounded text-sm">|&lt;</button>
                <button onClick={() => goToMove(Math.max(-1, currentMoveIndex - 1))} className="px-3 py-1 bg-coach-surface rounded text-sm">&lt;</button>
                <button onClick={() => goToMove(Math.min(selectedGame.moves.length - 1, currentMoveIndex + 1))} className="px-3 py-1 bg-coach-surface rounded text-sm">&gt;</button>
                <button onClick={() => goToMove(selectedGame.moves.length - 1)} className="px-3 py-1 bg-coach-surface rounded text-sm">&gt;|</button>
              </div>
            </div>

            {/* Right panel */}
            <div className="lg:col-span-6 space-y-4">
              {/* Critique */}
              <CoachPanel critique={currentCritique} />

              {/* Move list */}
              <div className="bg-coach-surface rounded-xl p-4 max-h-48 overflow-y-auto">
                <MoveList
                  moves={selectedGame.moves.map((m, i) => ({
                    san: m.san,
                    side: m.side,
                    critique: analysis?.moveAnalyses[i]?.critique ? { label: analysis.moveAnalyses[i].critique!.label } : undefined,
                  }))}
                  currentMoveIndex={currentMoveIndex}
                  onMoveClick={goToMove}
                />
              </div>

              {/* Key moments */}
              {analysis && analysis.keyMoments.length > 0 && (
                <div className="bg-coach-surface rounded-xl p-4">
                  <h3 className="text-xs font-semibold text-coach-muted uppercase tracking-wide mb-2">Key Moments</h3>
                  <div className="space-y-2">
                    {analysis.keyMoments.map((m, i) => (
                      <button
                        key={i}
                        onClick={() => goToMove(selectedGame.moves.findIndex((mv) => mv.fen === m.fen))}
                        className="w-full text-left px-3 py-2 rounded hover:bg-coach-bg/50 text-sm"
                      >
                        <span className={`font-medium ${critiqueColor(m.label)}`}>
                          {m.label}
                        </span>
                        <span className="text-coach-muted ml-2">
                          Move {m.moveNumber} ({m.side === "w" ? "White" : "Black"}): {m.moveSan}
                        </span>
                        <span className="text-coach-muted ml-2">Best: {m.bestMoveSan}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              {analysis && (
                <div className="flex gap-2">
                  <button
                    onClick={exportAnnotated}
                    className="px-4 py-2 bg-coach-surface border border-gray-700 rounded-lg text-sm text-coach-muted hover:text-coach-text"
                  >
                    Export Annotated PGN
                  </button>
                  <button
                    onClick={createDrills}
                    disabled={drillsCreated}
                    className="px-4 py-2 bg-coach-accent rounded-lg text-sm text-white hover:bg-coach-accent/80 disabled:opacity-50"
                  >
                    {drillsCreated ? "Drills Created" : "Create Drills from Game"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
