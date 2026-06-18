import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateMaze, timeLimitFor, scoreForLevel, DIR_VEC, todayISO, dailySeed, type Dir } from "./maze";

const LevelRunSchema = z.object({
  level: z.number().int().min(1).max(200),
  seed: z.number().int(),
  moves: z.string().regex(/^[UDLR]*$/).max(2000),
  timeUsed: z.number().int().min(0).max(3600),
  hintsUsed: z.number().int().min(0).max(20),
});

const SubmitSchema = z.object({
  mode: z.enum(["normal", "daily"]),
  runs: z.array(LevelRunSchema).min(1).max(50),
  startLevel: z.number().int().min(1).max(200),
});

type ValidationResult = { ok: true; totalScore: number; finalLevel: number; totalMoves: number; totalTime: number } | { ok: false; reason: string };

function validateRuns(runs: z.infer<typeof LevelRunSchema>[], startLevel: number, mode: "normal" | "daily"): ValidationResult {
  let totalScore = 0;
  let totalMoves = 0;
  let totalTime = 0;
  let expectedLevel = startLevel;
  let lastClearedLevel = startLevel - 1;

  for (const run of runs) {
    if (run.level !== expectedLevel) return { ok: false, reason: `Level mismatch (expected ${expectedLevel}, got ${run.level})` };
    // Daily mode: only one level allowed (level 1), seed must match today
    if (mode === "daily") {
      if (run.level !== 1) return { ok: false, reason: "Daily mode is single-level" };
      if (run.seed !== dailySeed()) return { ok: false, reason: "Invalid daily seed" };
    }
    // Anti-cheat: minimum time per move
    const minMs = run.moves.length * 40;
    if (run.timeUsed * 1000 < minMs - 1000) return { ok: false, reason: `Impossibly fast on level ${run.level}` };
    // Time limit
    if (run.timeUsed > timeLimitFor(run.level)) return { ok: false, reason: `Time limit exceeded on level ${run.level}` };

    // Replay maze
    const maze = generateMaze(run.level, run.seed);
    let r = maze.start[0], c = maze.start[1];
    let reached = false;
    for (const ch of run.moves) {
      const [dr, dc] = DIR_VEC[ch as Dir];
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= maze.size || nc >= maze.size) continue;
      if (maze.grid[nr][nc] === 1) continue;
      r = nr; c = nc;
      if (r === maze.goal[0] && c === maze.goal[1]) { reached = true; break; }
    }
    if (!reached) return { ok: false, reason: `Level ${run.level} not completed` };

    const timeLeft = timeLimitFor(run.level) - run.timeUsed;
    totalScore += scoreForLevel(run.level, timeLeft, run.hintsUsed);
    totalMoves += run.moves.length;
    totalTime += run.timeUsed;
    lastClearedLevel = run.level;
    expectedLevel = run.level + 1;
  }

  return { ok: true, totalScore, finalLevel: lastClearedLevel, totalMoves, totalTime };
}

export const submitScore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => SubmitSchema.parse(d))
  .handler(async ({ data, context }) => {
    const result = validateRuns(data.runs, data.startLevel, data.mode);
    if (!result.ok) return { ok: false as const, reason: result.reason };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (data.mode === "daily") {
      const date = todayISO();
      const { error } = await supabaseAdmin
        .from("daily_scores")
        .upsert(
          {
            user_id: context.userId,
            challenge_date: date,
            score: result.totalScore,
            level_reached: result.finalLevel,
            moves: result.totalMoves,
            time_used: result.totalTime,
          },
          { onConflict: "user_id,challenge_date", ignoreDuplicates: false },
        );
      if (error) return { ok: false as const, reason: error.message };
      return { ok: true as const, score: result.totalScore, level: result.finalLevel, best: result.totalScore, daily: true };
    }

    // Normal: update best_score / best_level / games_played / checkpoint
    const { data: existing } = await supabaseAdmin
      .from("scores")
      .select("best_score, best_level, games_played, checkpoint_level")
      .eq("user_id", context.userId)
      .maybeSingle();

    const prevBest = existing?.best_score ?? 0;
    const newBest = Math.max(prevBest, result.totalScore);
    const newBestLevel = Math.max(existing?.best_level ?? 1, result.finalLevel);
    // Checkpoint stores the NEXT level to resume at, not the one just cleared,
    // otherwise "continue from checkpoint" would replay an already-cleared level.
    const newCheckpoint = Math.max(existing?.checkpoint_level ?? 1, Math.min(200, result.finalLevel + 1));
    const games = (existing?.games_played ?? 0) + 1;

    if (existing) {
      await supabaseAdmin.from("scores").update({
        best_score: newBest,
        best_level: newBestLevel,
        checkpoint_level: newCheckpoint,
        games_played: games,
        updated_at: new Date().toISOString(),
      }).eq("user_id", context.userId);
    } else {
      await supabaseAdmin.from("scores").insert({
        user_id: context.userId,
        best_score: newBest,
        best_level: newBestLevel,
        checkpoint_level: newCheckpoint,
        games_played: games,
      });
    }

    return { ok: true as const, score: result.totalScore, level: result.finalLevel, best: newBest, isNewBest: result.totalScore > prevBest };
  });

// Save checkpoint as user clears each level (so resume works even mid-session)
export const saveCheckpoint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ level: z.number().int().min(1).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("scores")
      .select("checkpoint_level")
      .eq("user_id", context.userId)
      .maybeSingle();
    const newCheckpoint = Math.max(existing?.checkpoint_level ?? 1, data.level);
    if (existing) {
      await supabaseAdmin.from("scores").update({ checkpoint_level: newCheckpoint }).eq("user_id", context.userId);
    } else {
      await supabaseAdmin.from("scores").insert({ user_id: context.userId, checkpoint_level: newCheckpoint });
    }
    return { ok: true, checkpoint: newCheckpoint };
  });