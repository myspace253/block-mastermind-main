import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Gamepad2, Trophy, Medal, ArrowLeft, Calendar } from "lucide-react";
import { useState } from "react";
import { todayISO } from "@/lib/maze";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({ meta: [{ title: "Leaderboard — BLOCKMAZE" }, { name: "description", content: "Top players BLOCKMAZE — global player leaderboard." }] }),
  component: LeaderboardPage,
});

type Row = { user_id: string; best_score: number; best_level: number; games_played: number; profiles: { username: string } | null };
type DailyRow = { user_id: string; score: number; level_reached: number; moves: number; time_used: number; profiles: { username: string } | null };

async function fetchProfiles(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, string>();
  const { data, error } = await supabase.from("profiles").select("id, username").in("id", userIds);
  if (error) throw error;
  return new Map((data ?? []).map((profile: { id: string; username: string }) => [profile.id, profile.username]));
}

function LeaderboardPage() {
  const [tab, setTab] = useState<"all" | "daily">("all");
  const today = todayISO();

  const { data, isLoading } = useQuery({
    queryKey: ["leaderboard"],
    enabled: tab === "all",
    queryFn: async () => {
      const { data: scores, error } = await supabase
        .from("scores")
        .select("user_id, best_score, best_level, games_played")
        .order("best_score", { ascending: false })
        .limit(50);
      if (error) throw error;
      const rows = (scores ?? []) as Omit<Row, "profiles">[];
      const profileIds = Array.from(new Set(rows.map((row) => row.user_id)));
      const profileMap = await fetchProfiles(profileIds);
      return rows.map((row) => ({
        ...row,
        profiles: profileMap.has(row.user_id) ? { username: profileMap.get(row.user_id)! } : null,
      }));
    },
  });

  const { data: daily, isLoading: dailyLoading } = useQuery({
    queryKey: ["daily-leaderboard", today],
    enabled: tab === "daily",
    queryFn: async () => {
      const { data: scores, error } = await supabase
        .from("daily_scores")
        .select("user_id, score, level_reached, moves, time_used")
        .eq("challenge_date", today)
        .order("score", { ascending: false })
        .limit(50);
      if (error) throw error;
      const rows = (scores ?? []) as Omit<DailyRow, "profiles">[];
      const profileIds = Array.from(new Set(rows.map((row) => row.user_id)));
      const profileMap = await fetchProfiles(profileIds);
      return rows.map((row) => ({
        ...row,
        profiles: profileMap.has(row.user_id) ? { username: profileMap.get(row.user_id)! } : null,
      }));
    },
  });

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="cyber-grid-bg pointer-events-none absolute inset-0 opacity-25 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute top-0 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#06ffa5] opacity-15 blur-[120px]" />

      <header className="relative z-10 flex items-center justify-between px-6 py-5 md:px-12">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-gradient-to-br from-[#ff006e] to-[#8338ec] shadow-[0_0_20px_rgba(255,0,110,0.5)]">
            <Gamepad2 className="h-5 w-5 text-white" />
          </div>
          <span className="font-[Orbitron] text-lg font-bold tracking-widest">BLOCKMAZE</span>
        </Link>
        <Link to="/" className="flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Home
        </Link>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 pb-16">
        <div className="text-center">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#06ffa5] to-[#3a86ff] shadow-[0_0_30px_rgba(6,255,165,0.6)]">
            <Trophy className="h-8 w-8 text-[#0f0f1e]" />
          </div>
          <h1 className="font-[Orbitron] text-4xl font-black tracking-wide md:text-5xl">
            <span className="bg-gradient-to-r from-[#06ffa5] to-[#3a86ff] bg-clip-text text-transparent">LEADERBOARD</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Top 50 BLOCKMAZE players</p>
        </div>

        <div className="mt-6 flex justify-center gap-2">
          <button onClick={() => setTab("all")} className={`rounded-lg px-5 py-2 font-[Orbitron] text-xs font-bold tracking-wider transition ${tab === "all" ? "bg-gradient-to-r from-[#06ffa5] to-[#3a86ff] text-[#0f0f1e]" : "border border-[#8338ec]/40 text-muted-foreground hover:text-foreground"}`}>ALL-TIME</button>
          <button onClick={() => setTab("daily")} className={`inline-flex items-center gap-1.5 rounded-lg px-5 py-2 font-[Orbitron] text-xs font-bold tracking-wider transition ${tab === "daily" ? "bg-gradient-to-r from-[#3a86ff] to-[#8338ec] text-white" : "border border-[#8338ec]/40 text-muted-foreground hover:text-foreground"}`}>
            <Calendar className="h-3.5 w-3.5" /> DAILY ({today})
          </button>
        </div>

        <div className="glass-panel mt-10 overflow-hidden rounded-2xl">
          {tab === "all" ? (
            isLoading ? (
            <div className="p-12 text-center text-muted-foreground">Loading...</div>
          ) : !data || data.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-muted-foreground">No players on the leaderboard yet.</p>
              <Link to="/game" className="mt-4 inline-block rounded-lg bg-gradient-to-r from-[#ff006e] to-[#8338ec] px-6 py-2.5 font-[Orbitron] text-sm font-bold tracking-wider text-white">
                Be the first!
              </Link>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#8338ec]/20 text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 text-left">Rank</th>
                  <th className="px-4 py-3 text-left">Player</th>
                  <th className="px-4 py-3 text-right">Level</th>
                  <th className="px-4 py-3 text-right">Games</th>
                  <th className="px-4 py-3 text-right">Score</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row, i) => {
                  const rank = i + 1;
                  const medalColor = rank === 1 ? "#FFD700" : rank === 2 ? "#C0C0C0" : rank === 3 ? "#CD7F32" : null;
                  return (
                    <tr key={row.user_id} className="border-b border-[#8338ec]/10 transition hover:bg-[#8338ec]/10">
                      <td className="px-4 py-3">
                        {medalColor ? (
                          <span className="inline-flex items-center gap-1 font-[Orbitron] font-bold" style={{ color: medalColor }}>
                            <Medal className="h-4 w-4" /> {rank}
                          </span>
                        ) : (
                          <span className="font-[Orbitron] text-muted-foreground">{rank}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium">@{row.profiles?.username ?? "anon"}</td>
                      <td className="px-4 py-3 text-right font-[Orbitron] text-[#ff006e]">{row.best_level}</td>
                      <td className="px-4 py-3 text-right text-sm text-muted-foreground">{row.games_played}</td>
                      <td className="px-4 py-3 text-right font-[Orbitron] font-bold text-[#06ffa5]" style={{ textShadow: "0 0 10px rgba(6,255,165,0.4)" }}>
                        {row.best_score.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            )
          ) : (
            dailyLoading ? (
              <div className="p-12 text-center text-muted-foreground">Loading...</div>
            ) : !daily || daily.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-muted-foreground">No one has played the daily challenge today.</p>
                <Link to="/daily" className="mt-4 inline-block rounded-lg bg-gradient-to-r from-[#3a86ff] to-[#8338ec] px-6 py-2.5 font-[Orbitron] text-sm font-bold tracking-wider text-white">Play Daily</Link>
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[#8338ec]/20 text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3 text-left">Rank</th>
                    <th className="px-4 py-3 text-left">Player</th>
                    <th className="px-4 py-3 text-right">Moves</th>
                    <th className="px-4 py-3 text-right">Time</th>
                    <th className="px-4 py-3 text-right">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {daily.map((row, i) => {
                    const rank = i + 1;
                    const medalColor = rank === 1 ? "#FFD700" : rank === 2 ? "#C0C0C0" : rank === 3 ? "#CD7F32" : null;
                    return (
                      <tr key={row.user_id} className="border-b border-[#8338ec]/10 transition hover:bg-[#8338ec]/10">
                        <td className="px-4 py-3">
                          {medalColor ? <span className="inline-flex items-center gap-1 font-[Orbitron] font-bold" style={{ color: medalColor }}><Medal className="h-4 w-4" /> {rank}</span> : <span className="font-[Orbitron] text-muted-foreground">{rank}</span>}
                        </td>
                        <td className="px-4 py-3 font-medium">@{row.profiles?.username ?? "anon"}</td>
                        <td className="px-4 py-3 text-right text-sm text-muted-foreground">{row.moves}</td>
                        <td className="px-4 py-3 text-right text-sm text-muted-foreground">{row.time_used}s</td>
                        <td className="px-4 py-3 text-right font-[Orbitron] font-bold text-[#3a86ff]" style={{ textShadow: "0 0 10px rgba(58,134,255,0.4)" }}>{row.score.toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}
        </div>

        <div className="mt-8 text-center">
          <Link to="/game" className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#ff006e] to-[#8338ec] px-8 py-3 font-[Orbitron] text-sm font-bold tracking-wider text-white shadow-[0_0_30px_rgba(255,0,110,0.4)]">
            PLAY NOW
          </Link>
        </div>
      </main>
    </div>
  );
}