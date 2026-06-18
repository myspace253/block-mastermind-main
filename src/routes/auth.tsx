import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Gamepad2, Loader2 } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign In — BLOCKMAZE" }, { name: "description", content: "Sign in or sign up to save your score and join the BLOCKMAZE leaderboard." }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) navigate({ to: "/game" });
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "signup") {
        if (username.trim().length < 3) {
          toast.error("Username must be at least 3 characters");
          return;
        }
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/game`,
            data: { username: username.trim() },
          },
        });
        if (error) throw error;
        toast.success("Account created! Redirecting to the game...");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back!");
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative grid min-h-screen place-items-center px-4">
      <div className="cyber-grid-bg pointer-events-none absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute top-1/4 left-1/4 h-72 w-72 rounded-full bg-[#ff006e] opacity-20 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-1/4 right-1/4 h-72 w-72 rounded-full bg-[#3a86ff] opacity-20 blur-[120px]" />

      <div className="glass-panel relative z-10 w-full max-w-md rounded-2xl p-8">
        <Link to="/" className="mb-8 flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-gradient-to-br from-[#ff006e] to-[#8338ec] shadow-[0_0_20px_rgba(255,0,110,0.5)]">
            <Gamepad2 className="h-5 w-5 text-white" />
          </div>
          <span className="font-[Orbitron] text-lg font-bold tracking-widest">BLOCKMAZE</span>
        </Link>

        <h1 className="font-[Orbitron] text-2xl font-bold">{mode === "signin" ? "Welcome Back" : "Create Account"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "signin" ? "Sign in to continue playing" : "Sign up to save your score & join the leaderboard"}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                maxLength={20}
                pattern="[a-zA-Z0-9_]+"
                placeholder="player_one"
                className="w-full rounded-lg border border-[#8338ec]/30 bg-[#0f0f1e]/60 px-4 py-3 text-sm outline-none transition focus:border-[#ff006e] focus:ring-2 focus:ring-[#ff006e]/30"
              />
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[#8338ec]/30 bg-[#0f0f1e]/60 px-4 py-3 text-sm outline-none transition focus:border-[#ff006e] focus:ring-2 focus:ring-[#ff006e]/30"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              placeholder="••••••••"
              className="w-full rounded-lg border border-[#8338ec]/30 bg-[#0f0f1e]/60 px-4 py-3 text-sm outline-none transition focus:border-[#ff006e] focus:ring-2 focus:ring-[#ff006e]/30"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#ff006e] to-[#8338ec] py-3 font-[Orbitron] text-sm font-bold tracking-wider text-white shadow-[0_0_20px_rgba(255,0,110,0.4)] transition hover:shadow-[0_0_30px_rgba(255,0,110,0.7)] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "signin" ? "SIGN IN" : "CREATE ACCOUNT"}
          </button>
        </form>

        <button
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="mt-6 w-full text-center text-sm text-muted-foreground transition hover:text-[#06ffa5]"
        >
          {mode === "signin" ? "Don't have an account? " : "Already have an account? "}
          <span className="font-medium text-[#06ffa5]">{mode === "signin" ? "Sign Up" : "Sign In"}</span>
        </button>
      </div>
    </div>
  );
}