import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { generateMaze, timeLimitFor, shortestPath, dailySeed, todayISO, scoreForLevel, type Maze, type Dir } from "@/lib/maze";
import { submitScore } from "@/lib/game.functions";
import { MazeBoard } from "@/components/MazeBoard";
import { toast } from "sonner";
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Gamepad2, Lightbulb, Trophy, Calendar, ArrowLeft as Back } from "lucide-react";

type DailyTopRow = { user_id: string; score: number };
type DailyTopProfile = { username: string; score: number };

async function fetchDailyTopProfiles(scores: DailyTopRow[]) {
  if (scores.length === 0) return [] as DailyTopProfile[];
  const userIds = Array.from(new Set(scores.map((row) => row.user_id)));
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, username")
    .in("id", userIds);

  if (error) {
    console.error(error);
    return [] as DailyTopProfile[];
  }

  const profileMap = new Map((profiles ?? []).map((profile: { id: string; username: string }) => [profile.id, profile.username]));
  return scores.map((row) => ({
    username: profileMap.get(row.user_id) ?? "anon",
    score: row.score,
  }));
}

export const Route = createFileRoute("/daily")({
  head: () => ({ meta: [{ title: "Daily Challenge — BLOCKMAZE" }, { name: "description", content: "BLOCKMAZE daily maze — the same for every player. One attempt per day." }] }),
  component: DailyPage,
});

function DailyPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const today = useMemo(() => todayISO(), []);
  const seed = useMemo(() => dailySeed(), []);
  const maze: Maze = useMemo(() => generateMaze(1, seed), [seed]);

  const [status, setStatus] = useState<"idle" | "playing" | "won" | "lost">("idle");
  const [pos, setPos] = useState<[number, number]>(maze.start);
  const [lastMove, setLastMove] = useState<{ dr: number; dc: number; n: number } | null>(null);
  const [timeLeft, setTimeLeft] = useState(timeLimitFor(1));
  const [moves, setMoves] = useState("");
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintPath, setHintPath] = useState<[number, number][] | null>(null);
  const [hintCooldown, setHintCooldown] = useState(0);
  const [alreadyPlayed, setAlreadyPlayed] = useState<null | { score: number; level_reached: number }>(null);
  const [topToday, setTopToday] = useState<{ username: string; score: number }[]>([]);
  const submittedRef = useRef(false);

  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [loading, user, navigate]);

  useEffect(() => {
    if (!user) return;

    supabase
      .from("daily_scores")
      .select("score, level_reached")
      .eq("user_id", user.id)
      .eq("challenge_date", today)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setAlreadyPlayed({ score: data.score, level_reached: data.level_reached });
      });

    const fetchTopToday = async () => {
      const { data: scores, error } = await supabase
        .from("daily_scores")
        .select("user_id, score")
        .eq("challenge_date", today)
        .order("score", { ascending: false })
        .limit(10);

      if (error) {
        console.error(error);
        return;
      }

      setTopToday(await fetchDailyTopProfiles(scores ?? []));
    };

    fetchTopToday();
  }, [user, today]);

  useEffect(() => {
    if (status !== "playing") return;
    const t = setInterval(() => setTimeLeft((s) => { if (s <= 1) { setStatus("lost"); return 0; } return s - 1; }), 1000);
    return () => clearInterval(t);
  }, [status]);

  useEffect(() => {
    if (hintCooldown <= 0) return;
    const t = setInterval(() => setHintCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [hintCooldown]);

  const move = useCallback((dir: Dir) => {
    if (status !== "playing") return;
    const dr = dir === "U" ? -1 : dir === "D" ? 1 : 0;
    const dc = dir === "L" ? -1 : dir === "R" ? 1 : 0;
    const nr = pos[0] + dr, nc = pos[1] + dc;
    if (nr < 0 || nc < 0 || nr >= maze.size || nc >= maze.size) return;
    if (maze.grid[nr][nc] === 1) return;
    setPos([nr, nc]);
    setMoves((m) => m + dir);
    setLastMove({ dr, dc, n: Date.now() });
    if (hintPath) setHintPath(null);
    if (nr === maze.goal[0] && nc === maze.goal[1]) setStatus("won");
  }, [maze, status, hintPath, pos]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "arrowup" || k === "w") { e.preventDefault(); move("U"); }
      else if (k === "arrowdown" || k === "s") { e.preventDefault(); move("D"); }
      else if (k === "arrowleft" || k === "a") { e.preventDefault(); move("L"); }
      else if (k === "arrowright" || k === "d") { e.preventDefault(); move("R"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  const showHint = () => {
    if (status !== "playing" || hintCooldown > 0) return;
    const p = shortestPath(maze, pos);
    if (!p) return;
    setHintPath(p.slice(1));
    setHintsUsed((h) => h + 1);
    setHintCooldown(20);
    setTimeout(() => setHintPath(null), 3500);
  };

  const start = () => {
    setStatus("playing");
    setPos(maze.start);
    setMoves("");
    setHintsUsed(0);
    setTimeLeft(timeLimitFor(1));
    submittedRef.current = false;
  };

  // Submit on end
  useEffect(() => {
    if ((status === "won" || status === "lost") && user && !submittedRef.current && moves.length > 0) {
      submittedRef.current = true;
      const run = { level: 1, seed, moves, timeUsed: timeLimitFor(1) - timeLeft, hintsUsed };
      submitScore({ data: { mode: "daily" as const, startLevel: 1, runs: [run] } })
        .then((res) => {
          if (!res.ok) toast.error("Score rejected: " + res.reason);
          else {
            toast.success(`Daily score: ${res.score}`);
            setAlreadyPlayed({ score: res.score, level_reached: 1 });
          }
        })
        .catch(() => toast.error("Failed to submit daily score"));
    }
  }, [status, user, moves, hintsUsed, timeLeft, seed]);

  if (loading || !user) return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading...</div>;

  const scoreNow = status === "won" ? scoreForLevel(1, timeLeft, hintsUsed) : 0;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="cyber-grid-bg pointer-events-none absolute inset-0 opacity-20 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute top-0 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#3a86ff] opacity-20 blur-[120px]" />

      <header className="relative z-10 flex items-center justify-between px-4 py-4 md:px-8">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-gradient-to-br from-[#ff006e] to-[#8338ec] shadow-[0_0_20px_rgba(255,0,110,0.5)]"><Gamepad2 className="h-5 w-5 text-white" /></div>
          <span className="hidden font-[Orbitron] text-lg font-bold tracking-widest sm:inline">BLOCKMAZE</span>
        </Link>
        <div className="flex gap-2">
          <Link to="/game" className="rounded-md border border-[#8338ec]/40 px-3 py-1.5 text-xs transition hover:bg-[#8338ec]/10"><Back className="inline h-3.5 w-3.5" /> Game</Link>
          <Link to="/leaderboard" className="rounded-md border border-[#06ffa5]/40 px-3 py-1.5 text-xs text-[#06ffa5] transition hover:bg-[#06ffa5]/10"><Trophy className="inline h-3.5 w-3.5" /></Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 pb-12">
        <div className="text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#3a86ff]/40 bg-[#3a86ff]/10 px-4 py-1.5 text-xs font-medium text-[#3a86ff]">
            <Calendar className="h-3.5 w-3.5" /> {today}
          </div>
          <h1 className="font-[Orbitron] text-4xl font-black tracking-wide md:text-5xl">
            <span className="bg-gradient-to-r from-[#3a86ff] to-[#8338ec] bg-clip-text text-transparent">DAILY CHALLENGE</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Same maze for every player today. One attempt per account.</p>
        </div>

        <div className="glass-panel mt-8 rounded-2xl p-4 md:p-8 relative">
          {status === "idle" && !alreadyPlayed && (
            <div className="grid place-items-center py-12 text-center">
              <p className="mb-6 text-muted-foreground">Press start. Your score is validated on the server.</p>
              <button onClick={start} className="rounded-lg bg-gradient-to-r from-[#3a86ff] to-[#8338ec] px-10 py-4 font-[Orbitron] text-sm font-bold tracking-wider text-white shadow-[0_0_30px_rgba(58,134,255,0.5)]">START</button>
            </div>
          )}
          {alreadyPlayed && status === "idle" && (
            <div className="grid place-items-center py-12 text-center">
              <Trophy className="h-12 w-12 text-[#06ffa5]" style={{ filter: "drop-shadow(0 0 12px rgba(6,255,165,0.6))" }} />
              <p className="mt-4 font-[Orbitron] text-2xl font-bold">Done for today!</p>
              <p className="mt-1 text-sm text-muted-foreground">Your score: <span className="font-bold text-[#06ffa5]">{alreadyPlayed.score}</span></p>
              <p className="mt-1 text-xs text-muted-foreground">Come back tomorrow for a new maze.</p>
            </div>
          )}
          {status !== "idle" && (
            <>
              <div className="mb-4 grid grid-cols-3 gap-2">
                <Stat label="TIME" value={`${timeLeft}s`} color={timeLeft < 10 ? "#ff006e" : "#3a86ff"} />
                <Stat label="MOVES" value={moves.length} color="#06ffa5" />
                <Stat label="HINTS" value={hintsUsed} color="#ff006e" />
              </div>
              <MazeBoard maze={maze} pos={pos} lastMove={lastMove} hintPath={hintPath} />
              {status !== "playing" && (
                <div className="absolute inset-0 grid place-items-center rounded-2xl bg-[#0f0f1e]/85 backdrop-blur-sm">
                  <div className="text-center">
                    <div className="font-[Orbitron] text-4xl font-black" style={{ color: status === "won" ? "#06ffa5" : "#ff006e" }}>
                      {status === "won" ? "CLEARED" : "TIME UP"}
                    </div>
                    <p className="mt-2 text-muted-foreground">Score: <span className="font-bold text-foreground">{scoreNow}</span></p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {status === "playing" && (
          <>
            <div className="mt-4 flex justify-center">
              <button onClick={showHint} disabled={hintCooldown > 0} className="inline-flex items-center gap-2 rounded-lg border border-[#06ffa5]/50 bg-[#06ffa5]/10 px-4 py-2 text-sm font-medium text-[#06ffa5] disabled:opacity-40">
                <Lightbulb className="h-4 w-4" />{hintCooldown > 0 ? `${hintCooldown}s` : "Hint (-50)"}
              </button>
            </div>
            <div className="mx-auto mt-6 grid w-48 grid-cols-3 gap-2 md:hidden">
              <div /><CtrlBtn onClick={() => move("U")}><ArrowUp className="h-5 w-5" /></CtrlBtn><div />
              <CtrlBtn onClick={() => move("L")}><ArrowLeft className="h-5 w-5" /></CtrlBtn>
              <CtrlBtn onClick={() => move("D")}><ArrowDown className="h-5 w-5" /></CtrlBtn>
              <CtrlBtn onClick={() => move("R")}><ArrowRight className="h-5 w-5" /></CtrlBtn>
            </div>
          </>
        )}

        <section className="mt-10">
          <h2 className="mb-3 font-[Orbitron] text-lg font-bold tracking-wide text-[#3a86ff]">TOP TODAY</h2>
          <div className="glass-panel divide-y divide-[#8338ec]/15 rounded-xl">
            {topToday.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">No scores yet today.</div>
            ) : topToday.map((r, i) => (
              <div key={i} className="flex items-center justify-between px-4 py-2.5">
                <div className="flex items-center gap-3"><span className="font-[Orbitron] text-muted-foreground w-6">{i + 1}</span><span>@{r.username}</span></div>
                <span className="font-[Orbitron] font-bold text-[#06ffa5]">{r.score.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <div className="glass-panel rounded-xl px-3 py-3 text-center">
      <div className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 font-[Orbitron] text-2xl font-bold" style={{ color, textShadow: `0 0 12px ${color}80` }}>{value}</div>
    </div>
  );
}
function CtrlBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className="grid h-14 place-items-center rounded-lg border border-[#8338ec]/50 bg-[#0f0f1e]/60 active:scale-95 active:bg-[#8338ec]/30">{children}</button>;
}