"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { searchOpenings, getOpeningFamilies, getOpeningsIndex } from "@/lib/openings";
import type { OpeningIndexEntry } from "@/lib/types";
import { ChessBoard } from "@/components/ChessBoard";

export default function OpeningsPage() {
  const [query, setQuery] = useState("");
  const [selectedFamily, setSelectedFamily] = useState<string | null>(null);
  const [selectedOpening, setSelectedOpening] = useState<OpeningIndexEntry | null>(null);

  const families = useMemo(() => getOpeningFamilies(), []);

  const filteredOpenings = useMemo(() => {
    let results: OpeningIndexEntry[];

    if (query.trim()) {
      results = searchOpenings(query.trim());
    } else {
      results = getOpeningsIndex();
    }

    if (selectedFamily) {
      results = results.filter((o) => o.family === selectedFamily);
    }

    return results;
  }, [query, selectedFamily]);

  const handleFamilyClick = (familyName: string) => {
    if (selectedFamily === familyName) {
      setSelectedFamily(null);
    } else {
      setSelectedFamily(familyName);
      setSelectedOpening(null);
    }
  };

  const handleOpeningClick = (opening: OpeningIndexEntry) => {
    setSelectedOpening(opening);
  };

  const handleClearFilters = () => {
    setQuery("");
    setSelectedFamily(null);
    setSelectedOpening(null);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold">Openings Library</h1>
        <p className="text-coach-muted mt-1">
          Browse, search, and explore chess openings. Select an opening to see its position and moves.
        </p>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, ECO code, or family..."
          className="w-full bg-coach-surface text-coach-text placeholder-coach-muted rounded-xl px-4 py-3 pr-10 border border-transparent focus:border-coach-accent focus:outline-none transition"
        />
        {(query || selectedFamily) && (
          <button
            onClick={handleClearFilters}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-coach-muted hover:text-coach-text transition text-sm"
            aria-label="Clear filters"
          >
            Clear
          </button>
        )}
      </div>

      {/* Main Layout: Sidebar + Content */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left Panel: Opening Families */}
        <aside className="lg:w-56 flex-shrink-0">
          <h2 className="text-sm font-semibold text-coach-muted uppercase tracking-wide mb-3">
            Families
          </h2>
          <div className="flex flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0">
            {families.map((fam) => (
              <button
                key={fam.name}
                onClick={() => handleFamilyClick(fam.name)}
                className={`text-left px-3 py-2 rounded-lg text-sm whitespace-nowrap transition ${
                  selectedFamily === fam.name
                    ? "bg-coach-accent text-white font-medium"
                    : "bg-coach-surface text-coach-text hover:bg-coach-surface/80"
                }`}
              >
                <span>{fam.name}</span>
                <span className="ml-2 text-xs opacity-60">({fam.count})</span>
              </button>
            ))}
          </div>
        </aside>

        {/* Center + Right Content */}
        <div className="flex-1 flex flex-col xl:flex-row gap-6 min-w-0">
          {/* Opening List */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-coach-muted uppercase tracking-wide">
                {selectedFamily ? selectedFamily : "All Openings"}
              </h2>
              <span className="text-xs text-coach-muted">
                {filteredOpenings.length} opening{filteredOpenings.length !== 1 ? "s" : ""}
              </span>
            </div>

            <div className="space-y-1 max-h-[60vh] overflow-y-auto pr-1">
              {filteredOpenings.length === 0 ? (
                <div className="bg-coach-surface rounded-xl p-6 text-center text-coach-muted">
                  No openings match your search. Try a different query or clear filters.
                </div>
              ) : (
                filteredOpenings.map((opening) => (
                  <button
                    key={`${opening.eco}-${opening.name}`}
                    onClick={() => handleOpeningClick(opening)}
                    className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${
                      selectedOpening?.eco === opening.eco &&
                      selectedOpening?.name === opening.name
                        ? "bg-coach-accent/20 border border-coach-accent"
                        : "bg-coach-surface hover:bg-coach-surface/80 border border-transparent"
                    }`}
                  >
                    <span className="text-xs font-mono font-bold text-coach-accent w-10 flex-shrink-0">
                      {opening.eco}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">{opening.name}</div>
                      <div className="text-xs text-coach-muted truncate">{opening.family}</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Right Panel: Opening Explorer */}
          {selectedOpening ? (
            <div className="xl:w-[420px] flex-shrink-0 space-y-4">
              <div className="bg-coach-surface rounded-xl p-5 space-y-4">
                {/* Opening Header */}
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-mono font-bold text-coach-accent">
                      {selectedOpening.eco}
                    </span>
                    <span className="text-xs text-coach-muted">{selectedOpening.family}</span>
                  </div>
                  <h3 className="text-xl font-bold">{selectedOpening.name}</h3>
                </div>

                {/* Chess Board */}
                <div className="flex justify-center">
                  <ChessBoard
                    fen={selectedOpening.fen}
                    boardWidth={360}
                    disabled
                  />
                </div>

                {/* PGN Moves */}
                <div>
                  <h4 className="text-xs font-semibold text-coach-muted uppercase tracking-wide mb-1">
                    Moves
                  </h4>
                  <div className="bg-coach-bg rounded-lg px-3 py-2 font-mono text-sm text-coach-text">
                    {selectedOpening.pgn}
                  </div>
                </div>

                {/* Repertoire Info (plan bullets / explanation) */}
                {"planBullets" in selectedOpening &&
                  Array.isArray(
                    (selectedOpening as OpeningIndexEntry & { planBullets?: string[] }).planBullets
                  ) && (
                    <div>
                      <h4 className="text-xs font-semibold text-coach-muted uppercase tracking-wide mb-2">
                        Repertoire Plan
                      </h4>
                      <ul className="space-y-1">
                        {(
                          (selectedOpening as OpeningIndexEntry & { planBullets: string[] })
                            .planBullets
                        ).map((bullet, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-sm text-coach-text"
                          >
                            <span className="text-coach-accent mt-0.5">&#8226;</span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                {"explanation" in selectedOpening &&
                  typeof (selectedOpening as OpeningIndexEntry & { explanation?: string })
                    .explanation === "string" && (
                    <div>
                      <h4 className="text-xs font-semibold text-coach-muted uppercase tracking-wide mb-1">
                        Explanation
                      </h4>
                      <p className="text-sm text-coach-muted leading-relaxed">
                        {
                          (selectedOpening as OpeningIndexEntry & { explanation: string })
                            .explanation
                        }
                      </p>
                    </div>
                  )}

                {/* Train Button */}
                <Link
                  href={`/trainer?eco=${encodeURIComponent(selectedOpening.eco)}`}
                  className="block w-full text-center bg-coach-accent text-white font-semibold rounded-xl py-3 hover:bg-coach-accent/90 transition"
                >
                  Train this opening
                </Link>
              </div>
            </div>
          ) : (
            <div className="xl:w-[420px] flex-shrink-0 hidden xl:flex items-center justify-center">
              <div className="bg-coach-surface rounded-xl p-10 text-center text-coach-muted">
                <div className="text-4xl mb-3 opacity-40">&#9816;</div>
                <p className="text-sm">Select an opening to explore its position and moves.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
