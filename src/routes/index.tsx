import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { Gamepad2, Trophy, Zap, Brain, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BLOCKMAZE — Neon Block Maze Puzzle Game" },
      { name: "description", content: "An isometric neon cyber-styled block maze puzzle game. Clear increasingly difficult levels, earn points, and compete on the global leaderboard." },
      { property: "og:title", content: "BLOCKMAZE — Neon Cyber Puzzle Game" },
      { property: "og:description", content: "Play a tiered isometric block maze puzzle. Climb the global player leaderboard." },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Grid background */}
      <div className="cyber-grid-bg pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      {/* Floating blocks decoration */}
      <div className="pointer-events-none absolute -top-20 -right-20 h-96 w-96 rounded-full bg-[#ff006e] opacity-20 blur-[120px]" />
      <div className="pointer-events-none absolute top-1/2 -left-32 h-96 w-96 rounded-full bg-[#3a86ff] opacity-20 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-1/3 h-72 w-72 rounded-full bg-[#06ffa5] opacity-15 blur-[120px]" />

      <header className="relative z-10 flex items-center justify-between px-6 py-5 md:px-12">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-gradient-to-br from-[#ff006e] to-[#8338ec] shadow-[0_0_20px_rgba(255,0,110,0.6)]">
            <Gamepad2 className="h-5 w-5 text-white" />
          </div>
          <span className="font-[Orbitron] text-xl font-bold tracking-widest">BLOCKMAZE</span>
        </div>
        <nav className="flex items-center gap-2 md:gap-4">
          <Link to="/leaderboard" className="rounded-md px-3 py-2 text-sm text-muted-foreground transition hover:text-foreground">Leaderboard</Link>
          <Link to="/auth" className="rounded-md border border-[#8338ec]/50 px-4 py-2 text-sm font-medium transition hover:bg-[#8338ec]/20">Sign In</Link>
        </nav>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6 pt-12 pb-24 md:pt-20">
        <section className="text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#06ffa5]/40 bg-[#06ffa5]/10 px-4 py-1.5 text-xs font-medium text-[#06ffa5]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#06ffa5]" />
            NEON CYBER PUZZLE
          </div>
          <h1 className="font-[Orbitron] text-5xl font-black leading-[1.05] tracking-tight md:text-7xl">
            <span className="neon-text">BLOCK</span>
            <span className="text-foreground">MAZE</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground md:text-lg">
            Navigate your block through an isometric maze that gets trickier with every level.
            Dodge obstacles, reach the portal, and rack up points as fast as you can to climb the global leaderboard.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/game"
              className="group inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#ff006e] to-[#8338ec] px-8 py-4 font-[Orbitron] text-sm font-bold tracking-wider text-white shadow-[0_0_30px_rgba(255,0,110,0.5)] transition hover:shadow-[0_0_40px_rgba(255,0,110,0.8)]"
            >
              ENTER APP
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </Link>
            <Link
              to="/leaderboard"
              className="inline-flex items-center gap-2 rounded-lg border border-[#06ffa5]/50 bg-[#06ffa5]/5 px-8 py-4 font-[Orbitron] text-sm font-bold tracking-wider text-[#06ffa5] transition hover:bg-[#06ffa5]/10"
            >
              <Trophy className="h-4 w-4" />
              LEADERBOARD
            </Link>
          </div>
        </section>

        {/* Isometric preview */}
        <section className="mt-20 grid place-items-center">
          <div className="grid grid-cols-5 gap-1.5" style={{ transform: "rotateX(55deg) rotateZ(-45deg)", transformStyle: "preserve-3d" }}>
            {Array.from({ length: 25 }).map((_, i) => {
              const isPlayer = i === 12;
              const isGoal = i === 24;
              const isWall = [6, 7, 13, 17].includes(i);
              return (
                <div
                  key={i}
                  className="h-12 w-12 rounded-sm"
                  style={{
                    background: isPlayer
                      ? "linear-gradient(135deg, #ff006e, #8338ec)"
                      : isGoal
                        ? "linear-gradient(135deg, #06ffa5, #3a86ff)"
                        : isWall
                          ? "linear-gradient(135deg, #8338ec, #3a0a6e)"
                          : "rgba(131,56,236,0.15)",
                    boxShadow: isPlayer
                      ? "0 0 20px rgba(255,0,110,0.8), 0 12px 0 #4a0033"
                      : isGoal
                        ? "0 0 20px rgba(6,255,165,0.8), 0 12px 0 #00422a"
                        : isWall
                          ? "0 12px 0 #2a0848"
                          : "0 6px 0 rgba(131,56,236,0.1)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    animation: `float-grid 3s ease-in-out ${i * 0.05}s infinite`,
                  }}
                />
              );
            })}
          </div>
        </section>

        {/* Features */}
        <section className="mt-24 grid gap-4 md:grid-cols-3">
          {[
            { icon: Brain, title: "Tiered Levels", desc: "Start with a simple 5x5 maze. Every level grows the grid, adds obstacles, and ramps up the challenge.", color: "#ff006e" },
            { icon: Zap, title: "Scoring System", desc: "Score is based on speed + level. The faster you clear higher levels, the more points you earn.", color: "#3a86ff" },
            { icon: Trophy, title: "Real Leaderboard", desc: "Compete against real players. Your best score is saved and displayed on the global leaderboard.", color: "#06ffa5" },
          ].map((f) => (
            <div key={f.title} className="glass-panel rounded-xl p-6">
              <div className="grid h-11 w-11 place-items-center rounded-lg" style={{ background: `${f.color}20`, border: `1px solid ${f.color}50` }}>
                <f.icon className="h-5 w-5" style={{ color: f.color }} />
              </div>
              <h3 className="mt-4 font-[Orbitron] text-lg font-bold tracking-wide">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </section>

        {/* How to play */}
        <section className="mt-20">
          <h2 className="text-center font-[Orbitron] text-3xl font-bold tracking-wide">HOW TO PLAY</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              ["01", "Sign Up / Login", "Create an account to save your score and join the leaderboard."],
              ["02", "Start the Game", "Press ENTER APP and you'll begin on level 1 with a small grid."],
              ["03", "Move the Block", "Use the arrow keys / WASD / on-screen buttons to move the block to the green portal."],
              ["04", "Level Up", "Reach the portal before time runs out. New levels are bigger with more obstacles."],
            ].map(([n, t, d]) => (
              <div key={n} className="glass-panel rounded-xl p-5">
                <div className="font-[Orbitron] text-3xl font-black text-[#8338ec]">{n}</div>
                <div className="mt-2 font-semibold">{t}</div>
                <div className="mt-1 text-sm text-muted-foreground">{d}</div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[#8338ec]/20 px-6 py-6 text-center text-xs text-muted-foreground">
        BLOCKMAZE © 2026 — Built by crypto_ditsy
      </footer>
    </div>
  );
}
