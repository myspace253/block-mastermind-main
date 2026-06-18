export type Cell = 0 | 1; // 0 empty, 1 wall
export type Maze = { grid: Cell[][]; size: number; start: [number, number]; goal: [number, number] };
export type Dir = "U" | "D" | "L" | "R";
export const DIR_VEC: Record<Dir, [number, number]> = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };

// Deterministic PRNG so server can reproduce client maze
export function mulberry32(seed: number) {
  let t = seed >>> 0;
  return function () {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeSeed(): number {
  return (Math.random() * 2 ** 32) >>> 0;
}

export function dailySeed(date = new Date()): number {
  const key = `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function todayISO(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function bfsReachable(grid: Cell[][], start: [number, number], goal: [number, number]) {
  const n = grid.length;
  const seen = Array.from({ length: n }, () => Array(n).fill(false));
  const q: [number, number][] = [start];
  seen[start[0]][start[1]] = true;
  while (q.length) {
    const [r, c] = q.shift()!;
    if (r === goal[0] && c === goal[1]) return true;
    for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]] as const) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
      if (seen[nr][nc] || grid[nr][nc] === 1) continue;
      seen[nr][nc] = true;
      q.push([nr, nc]);
    }
  }
  return false;
}

export function generateMaze(level: number, seed: number): Maze {
  const size = Math.min(13, 5 + Math.floor((level - 1) / 2));
  const density = Math.min(0.38, 0.18 + level * 0.018);
  const start: [number, number] = [0, 0];
  const goal: [number, number] = [size - 1, size - 1];
  const rng = mulberry32(seed);

  for (let attempt = 0; attempt < 400; attempt++) {
    const grid: Cell[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => (rng() < density ? 1 : 0)),
    );
    grid[start[0]][start[1]] = 0;
    grid[goal[0]][goal[1]] = 0;
    if (bfsReachable(grid, start, goal)) return { grid, size, start, goal };
  }
  // Fallback: empty grid
  const grid: Cell[][] = Array.from({ length: size }, () => Array(size).fill(0) as Cell[]);
  return { grid, size, start, goal };
}

export function timeLimitFor(level: number) {
  // seconds
  const base = 30 + Math.min(13, 5 + Math.floor((level - 1) / 2)) * 4;
  return Math.max(20, base - level);
}

// BFS shortest path → returns array of cells [start, ..., goal] or null
export function shortestPath(maze: Maze, from: [number, number]): [number, number][] | null {
  const n = maze.size;
  const seen = Array.from({ length: n }, () => Array(n).fill(false));
  const parent: Record<string, string | null> = {};
  const key = (r: number, c: number) => `${r},${c}`;
  const q: [number, number][] = [from];
  seen[from[0]][from[1]] = true;
  parent[key(from[0], from[1])] = null;
  while (q.length) {
    const [r, c] = q.shift()!;
    if (r === maze.goal[0] && c === maze.goal[1]) {
      const path: [number, number][] = [];
      let cur: string | null = key(r, c);
      while (cur) {
        const [pr, pc] = cur.split(",").map(Number);
        path.unshift([pr, pc]);
        cur = parent[cur];
      }
      return path;
    }
    for (const d of ["U", "D", "L", "R"] as Dir[]) {
      const [dr, dc] = DIR_VEC[d];
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
      if (seen[nr][nc] || maze.grid[nr][nc] === 1) continue;
      seen[nr][nc] = true;
      parent[key(nr, nc)] = key(r, c);
      q.push([nr, nc]);
    }
  }
  return null;
}

export function scoreForLevel(level: number, timeLeft: number, hintsUsed: number): number {
  return Math.max(0, level * 100 + timeLeft * 10 - hintsUsed * 50);
}