import { useEffect, useState } from "react";
import type { Maze } from "@/lib/maze";

type Props = {
  maze: Maze;
  pos: [number, number];
  lastMove: { dr: number; dc: number; n: number } | null;
  hintPath: [number, number][] | null;
};

export function MazeBoard({ maze, pos, lastMove, hintPath }: Props) {
  const cellSize = Math.max(26, Math.min(54, Math.floor(440 / maze.size)));
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    if (!lastMove) return;
    setRolling(true);
    const t = setTimeout(() => setRolling(false), 250);
    return () => clearTimeout(t);
  }, [lastMove]);

  const hintSet = new Set((hintPath ?? []).slice(0, 6).map(([r, c]) => `${r},${c}`));

  return (
    <div className="grid place-items-center" style={{ perspective: 1200 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${maze.size}, ${cellSize}px)`,
          gap: 3,
          transform: "rotateX(48deg) rotateZ(-38deg)",
          transformStyle: "preserve-3d",
        }}
      >
        {maze.grid.flatMap((row, r) =>
          row.map((cell, c) => {
            const isPlayer = pos[0] === r && pos[1] === c;
            const isGoal = maze.goal[0] === r && maze.goal[1] === c;
            const isStart = maze.start[0] === r && maze.start[1] === c;
            const isHint = !isPlayer && !isGoal && hintSet.has(`${r},${c}`) && cell === 0;

            const rollTransform = isPlayer && lastMove && rolling
              ? `translateZ(10px) rotateX(${lastMove.dr * 25}deg) rotateY(${lastMove.dc * -25}deg)`
              : isPlayer
                ? "translateZ(10px)"
                : undefined;

            return (
              <div
                key={`${r}-${c}`}
                className="rounded-sm"
                style={{
                  width: cellSize,
                  height: cellSize,
                  transition: "transform 220ms cubic-bezier(.34,1.56,.64,1), box-shadow 200ms",
                  background: isPlayer
                    ? "linear-gradient(135deg, #ff006e, #8338ec)"
                    : isGoal
                      ? "linear-gradient(135deg, #06ffa5, #3a86ff)"
                      : cell === 1
                        ? "linear-gradient(135deg, #8338ec, #3a0a6e)"
                        : isHint
                          ? "rgba(6,255,165,0.25)"
                          : isStart
                            ? "rgba(255,0,110,0.12)"
                            : "rgba(131,56,236,0.10)",
                  boxShadow: isPlayer
                    ? `0 0 30px rgba(255,0,110,0.9), 0 ${cellSize * 0.25}px 0 #4a0033`
                    : isGoal
                      ? `0 0 28px rgba(6,255,165,0.9), 0 ${cellSize * 0.25}px 0 #00422a`
                      : cell === 1
                        ? `0 ${cellSize * 0.25}px 0 #2a0848`
                        : isHint
                          ? `0 0 14px rgba(6,255,165,0.5), 0 ${cellSize * 0.1}px 0 rgba(6,255,165,0.2)`
                          : `0 ${cellSize * 0.1}px 0 rgba(131,56,236,0.15)`,
                  border: "1px solid rgba(255,255,255,0.08)",
                  transform: rollTransform,
                  animation: isGoal ? "glow-pulse 2.4s ease-in-out infinite" : undefined,
                }}
              />
            );
          }),
        )}
      </div>
    </div>
  );
}