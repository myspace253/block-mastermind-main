import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { generateMaze, timeLimitFor, shortestPath, makeSeed, scoreForLevel, type Maze, type Dir } from "@/lib/maze";
import { submitScore, saveCheckpoint } from "@/lib/game.functions";
import { toast } from "sonner";
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, RotateCcw, Trophy, Gamepad2, LogOut, Home, Lightbulb, Calendar } from "lucide-react";
import { MazeBoard } from "@/components/MazeBoard";

export const Route = createFileRoute("/game")({
  head: () => ({ meta: [{ title: "Play — BLOCKMAZE" }, { name: "description", content: "Play BLOCKMAZE: navigate a tiered neon block maze." }] }),
  component: GamePage,
});

type Status = "menu" | "playing" | "won" | "lost";
type LevelRun = { level: number; seed: number; moves: string; timeUsed: number; hintsUsed: number };

function hintTextFor(level: number) {
  if (level <= 2) return "The grid is still small — stick to the shortest path to the portal.";
  if (level <= 5) return "Look for diagonal routes — sometimes you need to backtrack before you can move forward.";
  if (level <= 10) return "Time is running low. Avoid dead ends, and use a hint if you're unsure.";
  return "Extreme level — watch for narrow passages. Every second counts!";
}

function GamePage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [status, setStatus] = useState<Status>("menu");
  const [startLevel, setStartLevel] = useState(1);
  const [level, setLevel] = useState(1);
  const [seed, setSeed] = useState(() => makeSeed());
  const [maze, setMaze] = useState<Maze>(() => generateMaze(1, 0));
  const [pos, setPos] = useState<[number, number]>([0, 0]);
  const [lastMove, setLastMove] = useState<{ dr: number; dc: number; n: number } | null>(null);
  const [timeLeft, setTimeLeft] = useState(timeLimitFor(1));
  const [moves, setMoves] = useState("");
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintPath, setHintPath] = useState<[number, number][] | null>(null);
  const [hintCooldown, setHintCooldown] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [runs, setRuns] = useState<LevelRun[]>([]);
  const [username, setUsername] = useState("");
  const [bestScore, setBestScore] = useState(0);
  const [checkpoint, setCheckpoint] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const submittedRef = useRef(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  // Load profile / score / checkpoint
  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("username").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (data?.username) setUsername(data.username);
    });
    supabase.from("scores").select("best_score, checkpoint_level").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      if (data) {
        setBestScore(data.best_score);
        setCheckpoint(data.checkpoint_level || 1);
      }
    });
  }, [user]);

  // Timer
  useEffect(() => {
    if (status !== "playing") return;
    const t = setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) { setStatus("lost"); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [status]);

  // Hint cooldown
  useEffect(() => {
    if (hintCooldown <= 0) return;
    const t = setInterval(() => setHintCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [hintCooldown]);

  const beginLevel = useCallback((lvl: number) => {
    const s = makeSeed();
    setLevel(lvl);
    setSeed(s);
    setMaze(generateMaze(lvl, s));
    setPos([0, 0]);
    setTimeLeft(timeLimitFor(lvl));
    setMoves("");
    setHintsUsed(0);
    setHintPath(null);
    setHintCooldown(0);
    setLastMove(null);
    setStatus("playing");
  }, []);

  const startNewRun = (fromLevel: number) => {
    submittedRef.current = false;
    setStartLevel(fromLevel);
    setTotalScore(0);
    setRuns([]);
    beginLevel(fromLevel);
  };

  const move = useCallback(
    (dir: Dir) => {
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
    },
    [maze, status, hintPath, pos],
  );

  // Keyboard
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
    const path = shortestPath(maze, pos);
    if (!path) return;
    setHintPath(path.slice(1));
    setHintsUsed((h) => h + 1);
    setHintCooldown(15);
    toast.message("Hint active (-50 points)", { description: "Cooldown 15s" });
    setTimeout(() => setHintPath(null), 3500);
  };

  const levelScore = useMemo(
    () => (status === "won" ? scoreForLevel(level, timeLeft, hintsUsed) : 0),
    [status, level, timeLeft, hintsUsed],
  );

  // Save checkpoint on level cleared (fire-and-forget)
  useEffect(() => {
    if (status !== "won" || !user) return;
    saveCheckpoint({ data: { level: Math.min(200, level + 1) } }).then((r) => {
      if (r?.ok && r.checkpoint > checkpoint) setCheckpoint(r.checkpoint);
    }).catch(() => { /* non-fatal */ });
  }, [status, level, user, checkpoint]);

  // Submit on game over
  useEffect(() => {
    if (status !== "lost" || !user || submittedRef.current) return;
    submittedRef.current = true;
    if (runs.length === 0) return;
    setSubmitting(true);
    submitScore({ data: { mode: "normal" as const, startLevel, runs } })
      .then((res) => {
        if (!res.ok) { toast.error("Score rejected: " + res.reason); return; }
        if ("isNewBest" in res && res.isNewBest) toast.success(`🏆 New best: ${res.score}!`);
        else toast.message(`Score saved: ${res.score}`);
        setBestScore(res.best);
      })
      .catch(() => toast.error("Failed to submit score"))
      .finally(() => setSubmitting(false));
  }, [status, user, runs, startLevel]);

  const nextLevel = () => {
    const run: LevelRun = {
      level,
      seed,
      moves,
      timeUsed: timeLimitFor(level) - timeLeft,
      hintsUsed,
    };
    setRuns((prev) => [...prev, run]);
    setTotalScore((s) => s + levelScore);
    beginLevel(level + 1);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  if (loading || !user) {
    return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="cyber-grid-bg pointer-events-none absolute inset-0 opacity-20 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-[#8338ec] opacity-20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-[#ff006e] opacity-20 blur-[120px]" />

      <header className="relative z-10 flex items-center justify-between px-4 py-4 md:px-8">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-gradient-to-br from-[#ff006e] to-[#8338ec] shadow-[0_0_20px_rgba(255,0,110,0.5)]">
            <Gamepad2 className="h-5 w-5 text-white" />
          </div>
          <span className="hidden font-[Orbitron] text-lg font-bold tracking-widest sm:inline">BLOCKMAZE</span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="hidden text-sm text-muted-foreground sm:inline">@{username}</span>
          <Link to="/daily" className="rounded-md border border-[#3a86ff]/40 px-3 py-1.5 text-xs text-[#3a86ff] transition hover:bg-[#3a86ff]/10" title="Daily Challenge">
            <Calendar className="inline h-3.5 w-3.5" />
          </Link>
          <Link to="/leaderboard" className="rounded-md border border-[#06ffa5]/40 px-3 py-1.5 text-xs text-[#06ffa5] transition hover:bg-[#06ffa5]/10">
            <Trophy className="inline h-3.5 w-3.5" />
          </Link>
          <Link to="/" className="rounded-md border border-[#8338ec]/40 px-3 py-1.5 text-xs transition hover:bg-[#8338ec]/10">
            <Home className="inline h-3.5 w-3.5" />
          </Link>
          <button onClick={signOut} className="rounded-md border border-[#ff006e]/40 px-3 py-1.5 text-xs text-[#ff006e] transition hover:bg-[#ff006e]/10">
            <LogOut className="inline h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-4 pb-8">
        {status === "menu" ? (
          <MenuPanel checkpoint={checkpoint} bestScore={bestScore} onStart={startNewRun} />
        ) : (
          <>
            <div className="mb-4 grid grid-cols-4 gap-2 md:gap-4">
              <Stat label="LEVEL" value={level} color="#ff006e" />
              <Stat label="SCORE" value={totalScore + levelScore} color="#8338ec" />
              <Stat label="TIME" value={`${timeLeft}s`} color={timeLeft < 10 ? "#ff006e" : "#3a86ff"} />
              <Stat label="MOVES" value={moves.length} color="#06ffa5" />
            </div>

            <div className="glass-panel relative rounded-2xl p-4 md:p-8">
              <MazeBoard maze={maze} pos={pos} lastMove={lastMove} hintPath={hintPath} />

              {status !== "playing" && (
                <div className="absolute inset-0 grid place-items-center rounded-2xl bg-[#0f0f1e]/85 backdrop-blur-sm">
                  <div className="text-center px-4">
                    {status === "won" ? (
                      <>
                        <div className="font-[Orbitron] text-5xl font-black neon-text">LEVEL CLEAR</div>
                        <p className="mt-3 text-muted-foreground">+{levelScore} points {hintsUsed > 0 && <span className="text-[#ff006e]">(−{hintsUsed * 50} hint)</span>}</p>
                        <button onClick={nextLevel} className="mt-6 rounded-lg bg-gradient-to-r from-[#06ffa5] to-[#3a86ff] px-8 py-3 font-[Orbitron] text-sm font-bold tracking-wider text-[#0f0f1e] shadow-[0_0_30px_rgba(6,255,165,0.5)]">
                          NEXT LEVEL →
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="font-[Orbitron] text-5xl font-black text-[#ff006e]" style={{ textShadow: "0 0 30px rgba(255,0,110,0.6)" }}>GAME OVER</div>
                        <p className="mt-3 text-muted-foreground">Final Score: <span className="font-bold text-foreground">{totalScore}</span></p>
                        <p className="text-xs text-muted-foreground">{submitting ? "Validating with server..." : `Best: ${Math.max(totalScore, bestScore)}`}</p>
                        <div className="mt-6 flex justify-center gap-2">
                          <button onClick={() => startNewRun(1)} className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#ff006e] to-[#8338ec] px-6 py-3 font-[Orbitron] text-xs font-bold tracking-wider text-white shadow-[0_0_30px_rgba(255,0,110,0.5)]">
                            <RotateCcw className="h-4 w-4" /> LEVEL 1
                          </button>
                          {checkpoint > 1 && (
                            <button onClick={() => startNewRun(checkpoint)} className="rounded-lg border border-[#06ffa5]/50 bg-[#06ffa5]/10 px-6 py-3 font-[Orbitron] text-xs font-bold tracking-wider text-[#06ffa5]">
                              CHECKPOINT L{checkpoint}
                            </button>
                          )}
                          <button onClick={() => setStatus("menu")} className="rounded-lg border border-[#8338ec]/50 px-6 py-3 font-[Orbitron] text-xs font-bold tracking-wider">MENU</button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={showHint}
                disabled={hintCooldown > 0 || status !== "playing"}
                className="inline-flex items-center gap-2 rounded-lg border border-[#06ffa5]/50 bg-[#06ffa5]/10 px-4 py-2 text-sm font-medium text-[#06ffa5] transition hover:bg-[#06ffa5]/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Lightbulb className="h-4 w-4" />
                {hintCooldown > 0 ? `Hint ${hintCooldown}s` : `Hint (-50)`}
              </button>
              <div className="text-xs text-muted-foreground italic">{hintTextFor(level)}</div>
            </div>

            {/* Mobile controls */}
            <div className="mx-auto mt-6 grid w-48 grid-cols-3 gap-2 md:hidden">
              <div />
              <CtrlBtn onClick={() => move("U")}><ArrowUp className="h-5 w-5" /></CtrlBtn>
              <div />
              <CtrlBtn onClick={() => move("L")}><ArrowLeft className="h-5 w-5" /></CtrlBtn>
              <CtrlBtn onClick={() => move("D")}><ArrowDown className="h-5 w-5" /></CtrlBtn>
              <CtrlBtn onClick={() => move("R")}><ArrowRight className="h-5 w-5" /></CtrlBtn>
            </div>

            <p className="mt-6 text-center text-xs text-muted-foreground">
              <kbd className="rounded border border-[#8338ec]/40 px-1.5 py-0.5">↑ ↓ ← →</kbd> / <kbd className="rounded border border-[#8338ec]/40 px-1.5 py-0.5">WASD</kbd>
            </p>
          </>
        )}
      </main>
    </div>
  );
}

function MenuPanel({ checkpoint, bestScore, onStart }: { checkpoint: number; bestScore: number; onStart: (lvl: number) => void }) {
  return (
    <div className="mx-auto mt-8 max-w-md">
      <div className="glass-panel rounded-2xl p-8 text-center">
        <h2 className="font-[Orbitron] text-3xl font-bold tracking-wide neon-text">READY?</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 text-left">
          <div className="rounded-lg border border-[#8338ec]/30 bg-[#0f0f1e]/40 p-3">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Best Score</div>
            <div className="font-[Orbitron] text-xl font-bold text-[#06ffa5]">{bestScore.toLocaleString()}</div>
          </div>
          <div className="rounded-lg border border-[#8338ec]/30 bg-[#0f0f1e]/40 p-3">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Checkpoint</div>
            <div className="font-[Orbitron] text-xl font-bold text-[#ff006e]">Level {checkpoint}</div>
          </div>
        </div>
        <button onClick={() => onStart(1)} className="mt-6 w-full rounded-lg bg-gradient-to-r from-[#ff006e] to-[#8338ec] py-3 font-[Orbitron] text-sm font-bold tracking-wider text-white shadow-[0_0_30px_rgba(255,0,110,0.5)]">
          NEW RUN (LEVEL 1)
        </button>
        {checkpoint > 1 && (
          <button onClick={() => onStart(checkpoint)} className="mt-2 w-full rounded-lg border border-[#06ffa5]/50 bg-[#06ffa5]/10 py-3 font-[Orbitron] text-sm font-bold tracking-wider text-[#06ffa5]">
            CONTINUE FROM LEVEL {checkpoint}
          </button>
        )}
        <Link to="/daily" className="mt-2 block w-full rounded-lg border border-[#3a86ff]/50 bg-[#3a86ff]/10 py-3 font-[Orbitron] text-sm font-bold tracking-wider text-[#3a86ff]">
          DAILY CHALLENGE
        </Link>
        <p className="mt-4 text-xs text-muted-foreground">Your checkpoint is automatically saved to your account after every level.</p>
      </div>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <div className="glass-panel rounded-xl px-3 py-3 text-center md:px-4">
      <div className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 font-[Orbitron] text-2xl font-bold" style={{ color, textShadow: `0 0 12px ${color}80` }}>{value}</div>
    </div>
  );
}

function CtrlBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="grid h-14 place-items-center rounded-lg border border-[#8338ec]/50 bg-[#0f0f1e]/60 text-foreground transition active:scale-95 active:bg-[#8338ec]/30">
      {children}
    </button>
  );
}