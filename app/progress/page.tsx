"use client";

import { useState, useEffect } from "react";
import { getAllCards, getAllAttempts, getGames, exportAllData, importAllData } from "@/lib/storage";
import { filterDueCards } from "@/lib/training/scheduler";
import type { TrainingCard, TrainingAttempt, GameRecord } from "@/lib/types";
import type { ExportedData } from "@/lib/storage/games";

export default function ProgressPage() {
  const [cards, setCards] = useState<TrainingCard[]>([]);
  const [attempts, setAttempts] = useState<TrainingAttempt[]>([]);
  const [games, setGames] = useState<GameRecord[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [accuracyByFamily, setAccuracyByFamily] = useState<Record<string, { correct: number; total: number }>>({});
  const [streakDays, setStreakDays] = useState(0);
  const [commonMistakes, setCommonMistakes] = useState<string[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const allCards = await getAllCards();
      const allAttempts = await getAllAttempts();
      const allGames = await getGames();
      const due = filterDueCards(allCards);

      setCards(allCards);
      setAttempts(allAttempts);
      setGames(allGames);
      setDueCount(due.length);

      // Accuracy by family
      const famMap: Record<string, { correct: number; total: number }> = {};
      for (const attempt of allAttempts) {
        const card = allCards.find((c) => c.id === attempt.cardId);
        if (!card) continue;
        const family = card.eco.slice(0, 1) || "Other";
        if (!famMap[family]) famMap[family] = { correct: 0, total: 0 };
        famMap[family].total++;
        if (attempt.correct) famMap[family].correct++;
      }
      setAccuracyByFamily(famMap);

      // Streak
      const days = new Set(allAttempts.map((a) => new Date(a.timestamp).toDateString()));
      let streak = 0;
      const today = new Date();
      for (let i = 0; i < 365; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        if (days.has(d.toDateString())) {
          streak++;
        } else if (i > 0) {
          break;
        }
      }
      setStreakDays(streak);

      // Common mistakes (eco codes with low accuracy)
      const mistakeThemes: string[] = [];
      for (const [fam, data] of Object.entries(famMap)) {
        if (data.total >= 3 && data.correct / data.total < 0.5) {
          mistakeThemes.push(`ECO ${fam}: ${Math.round((data.correct / data.total) * 100)}% accuracy`);
        }
      }
      setCommonMistakes(mistakeThemes);
    } catch {
      // DB not ready
    }
  }

  // Export data
  const handleExport = async () => {
    const data = await exportAllData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `openingcoach-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Import data
  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string) as ExportedData;
        await importAllData(data);
        await loadData();
      } catch {
        // Invalid file
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Progress</h1>

      {/* Overview stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-coach-surface rounded-xl p-4 text-center">
          <div className="text-3xl font-bold">{cards.length}</div>
          <div className="text-xs text-coach-muted mt-1">Total Cards</div>
        </div>
        <div className="bg-coach-surface rounded-xl p-4 text-center">
          <div className="text-3xl font-bold text-coach-accent">{dueCount}</div>
          <div className="text-xs text-coach-muted mt-1">Due Today</div>
        </div>
        <div className="bg-coach-surface rounded-xl p-4 text-center">
          <div className="text-3xl font-bold">{attempts.length}</div>
          <div className="text-xs text-coach-muted mt-1">Total Reviews</div>
        </div>
        <div className="bg-coach-surface rounded-xl p-4 text-center">
          <div className="text-3xl font-bold">{streakDays}</div>
          <div className="text-xs text-coach-muted mt-1">Day Streak</div>
        </div>
        <div className="bg-coach-surface rounded-xl p-4 text-center">
          <div className="text-3xl font-bold">{games.length}</div>
          <div className="text-xs text-coach-muted mt-1">Games Analyzed</div>
        </div>
      </div>

      {/* Accuracy by ECO family */}
      <div className="bg-coach-surface rounded-xl p-6">
        <h2 className="text-lg font-semibold mb-4">Accuracy by Opening Family</h2>
        {Object.keys(accuracyByFamily).length === 0 ? (
          <p className="text-sm text-coach-muted">No training data yet. Start drilling!</p>
        ) : (
          <div className="space-y-3">
            {Object.entries(accuracyByFamily).map(([family, data]) => {
              const pct = data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0;
              return (
                <div key={family}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>ECO {family}</span>
                    <span className="text-coach-muted">{pct}% ({data.correct}/{data.total})</span>
                  </div>
                  <div className="w-full bg-coach-bg rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all ${
                        pct >= 80 ? "bg-coach-best" : pct >= 60 ? "bg-coach-good" : pct >= 40 ? "bg-coach-inaccuracy" : "bg-coach-mistake"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Common mistakes */}
      {commonMistakes.length > 0 && (
        <div className="bg-coach-surface rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-3">Areas to Improve</h2>
          <ul className="space-y-1 text-sm text-coach-muted">
            {commonMistakes.map((m, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="text-coach-mistake">!</span> {m}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Recent games */}
      {games.length > 0 && (
        <div className="bg-coach-surface rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-3">Recent Games</h2>
          <div className="space-y-2">
            {games.slice(0, 10).map((g) => (
              <div key={g.id} className="flex justify-between items-center text-sm p-2 rounded hover:bg-coach-bg/50">
                <span>{g.white} vs {g.black}</span>
                <div className="flex items-center gap-3 text-coach-muted text-xs">
                  {g.openingName && <span>{g.openingName}</span>}
                  {g.openingAccuracy !== undefined && <span>{g.openingAccuracy}% acc</span>}
                  <span>{g.result}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Export/Import */}
      <div className="bg-coach-surface rounded-xl p-6">
        <h2 className="text-lg font-semibold mb-3">Data Management</h2>
        <div className="flex gap-3">
          <button
            onClick={handleExport}
            className="px-4 py-2 bg-coach-bg border border-gray-700 rounded-lg text-sm text-coach-muted hover:text-coach-text transition"
          >
            Export All Data (JSON)
          </button>
          <label className="px-4 py-2 bg-coach-bg border border-gray-700 rounded-lg text-sm text-coach-muted hover:text-coach-text cursor-pointer transition">
            Import Data
            <input type="file" accept=".json" onChange={handleImport} className="hidden" />
          </label>
        </div>
        <p className="text-xs text-coach-muted mt-2">
          Export backs up all training cards, attempts, games, and settings. Import will replace existing data.
        </p>
      </div>
    </div>
  );
}
