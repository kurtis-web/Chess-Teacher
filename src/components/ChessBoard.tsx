"use client";

import { Chessboard } from "react-chessboard";

interface ChessBoardProps {
  fen: string;
  onPieceDrop?: (from: string, to: string) => boolean;
  boardOrientation?: "white" | "black";
  boardWidth?: number;
  disabled?: boolean;
}

const CUSTOM_LIGHT_SQUARE = "#f0d9b5";
const CUSTOM_DARK_SQUARE = "#b58863";

export function ChessBoard({
  fen,
  onPieceDrop,
  boardOrientation = "white",
  boardWidth = 480,
  disabled = false,
}: ChessBoardProps) {
  const handlePieceDrop = (
    sourceSquare: string,
    targetSquare: string,
  ): boolean => {
    if (disabled || !onPieceDrop) return false;
    return onPieceDrop(sourceSquare, targetSquare);
  };

  return (
    <div className="rounded overflow-hidden shadow-lg">
      <Chessboard
        id="coach-board"
        position={fen}
        onPieceDrop={handlePieceDrop}
        boardOrientation={boardOrientation}
        boardWidth={boardWidth}
        arePiecesDraggable={!disabled}
        customBoardStyle={{
          borderRadius: "4px",
        }}
        customDarkSquareStyle={{ backgroundColor: CUSTOM_DARK_SQUARE }}
        customLightSquareStyle={{ backgroundColor: CUSTOM_LIGHT_SQUARE }}
      />
    </div>
  );
}
