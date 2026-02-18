"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getGames, getCardsDue, getAllCards } from "@/lib/storage";

export default function HomePage() {
  const [dueCount, setDueCount] = useState(0);
  const [totalCards, setTotalCards] = useState(0);
  const [recentGames, setRecentGames] = useState<{ id: string; white: string; black: string; openingName?: string; result: string }[]>([]);

  useEffect(() => {
    async function load() {
      try {
        const cards = await getAllCards();
        const due = await getCardsDue(Date.now());
        const games = await getGames();
        setTotalCards(cards.length);
        setDueCount(due.length);
        setRecentGames(games.slice(0, 5).map((g) => ({ id: g.id, white: g.white, black: g.black, openingName: g.openingName, result: g.result })));
      } catch {
        // DB not ready yet
      }
    }
    load();
  }, []);

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="text-center py-12">
        <h1 className="text-4xl font-bold mb-3">OpeningCoach</h1>
        <p className="text-coach-muted text-lg max-w-2xl mx-auto">
          Master chess openings with strict, tactical coaching. Train repertoire lines,
          play against a coach that critiques every move, and analyze your games.
        </p>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/trainer" className="block bg-coach-surface rounded-xl p-6 hover:bg-coach-surface/80 transition border border-transparent hover:border-coach-accent">
          <h2 className="text-xl font-semibold mb-2">Train Openings</h2>
          <p className="text-coach-muted text-sm">
            Guided mode, quizzes, and spaced repetition drills.
          </p>
          {dueCount > 0 && (
            <p className="mt-3 text-coach-accent font-medium text-sm">{dueCount} drills due today</p>
          )}
        </Link>

        <Link href="/play" className="block bg-coach-surface rounded-xl p-6 hover:bg-coach-surface/80 transition border border-transparent hover:border-coach-accent">
          <h2 className="text-xl font-semibold mb-2">Play vs Coach</h2>
          <p className="text-coach-muted text-sm">
            Play a game with instant critique after every move.
          </p>
        </Link>

        <Link href="/analyze" className="block bg-coach-surface rounded-xl p-6 hover:bg-coach-surface/80 transition border border-transparent hover:border-coach-accent">
          <h2 className="text-xl font-semibold mb-2">Analyze Games</h2>
          <p className="text-coach-muted text-sm">
            Import PGN, detect openings, find key moments and missed tactics.
          </p>
        </Link>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-coach-surface rounded-lg p-4 text-center">
          <div className="text-2xl font-bold">{totalCards}</div>
          <div className="text-coach-muted text-xs">Drill Cards</div>
        </div>
        <div className="bg-coach-surface rounded-lg p-4 text-center">
          <div className="text-2xl font-bold">{dueCount}</div>
          <div className="text-coach-muted text-xs">Due Today</div>
        </div>
        <div className="bg-coach-surface rounded-lg p-4 text-center">
          <div className="text-2xl font-bold">{recentGames.length}</div>
          <div className="text-coach-muted text-xs">Games Analyzed</div>
        </div>
        <div className="bg-coach-surface rounded-lg p-4 text-center">
          <Link href="/openings" className="text-coach-accent hover:underline text-sm">Browse Openings</Link>
        </div>
      </div>

      {/* Recent Games */}
      {recentGames.length > 0 && (
        <div className="bg-coach-surface rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-3">Recent Games</h3>
          <div className="space-y-2">
            {recentGames.map((g) => (
              <Link key={g.id} href={`/analyze?id=${g.id}`} className="flex justify-between items-center p-2 rounded hover:bg-coach-bg/50 transition">
                <span className="text-sm">{g.white} vs {g.black}</span>
                <span className="text-coach-muted text-xs">{g.openingName || "Unknown"} &middot; {g.result}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Quick Start */}
      <div className="bg-coach-surface rounded-xl p-6">
        <h3 className="text-lg font-semibold mb-3">Getting Started</h3>
        <ol className="list-decimal list-inside space-y-2 text-sm text-coach-muted">
          <li>Browse the <Link href="/openings" className="text-coach-accent hover:underline">Openings Library</Link> to explore repertoire lines</li>
          <li>Start <Link href="/trainer" className="text-coach-accent hover:underline">Training</Link> with Guided mode to learn move-by-move explanations</li>
          <li>Switch to Quiz mode to test yourself without hints</li>
          <li><Link href="/play" className="text-coach-accent hover:underline">Play against the Coach</Link> for real-time move critique</li>
          <li><Link href="/analyze" className="text-coach-accent hover:underline">Import your games</Link> to find mistakes and create drill cards</li>
        </ol>
      </div>
    </div>
  );
}
