
-- Daily challenge scores
CREATE TABLE public.daily_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_date date NOT NULL,
  score int NOT NULL,
  level_reached int NOT NULL,
  moves int NOT NULL,
  time_used int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, challenge_date)
);
GRANT SELECT ON public.daily_scores TO anon, authenticated;
GRANT ALL ON public.daily_scores TO service_role;
ALTER TABLE public.daily_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Daily scores are viewable by everyone" ON public.daily_scores FOR SELECT USING (true);
-- No insert/update policy: only service_role (via server validation) can write.

-- Lock scores table from direct writes by clients (server-validated only)
DROP POLICY IF EXISTS "Users can insert own score" ON public.scores;
DROP POLICY IF EXISTS "Users can update own score" ON public.scores;
REVOKE INSERT, UPDATE ON public.scores FROM authenticated, anon;

-- Add checkpoint column for resume
ALTER TABLE public.scores ADD COLUMN IF NOT EXISTS checkpoint_level int NOT NULL DEFAULT 1;
