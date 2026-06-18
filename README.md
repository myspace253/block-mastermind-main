# BLOCKMAZE

A neon cyber puzzle game built with React, TanStack Start, Vite, and Supabase.

## Overview

BLOCKMAZE is a browser-based maze game where players navigate a block through an isometric maze, submit scores, and compete on global and daily leaderboards.

The project uses:

- React 19 with TanStack Start for SSR and client/server integration
- Vite for development and production builds
- Supabase for auth, profiles, and leaderboard storage
- Tailwind CSS for styling

## Requirements

- bun
- Supabase project with `auth.users`, `profiles`, `scores`, and `daily_scores`

## Setup

1. Install dependencies:

   ```bash
   bun install
   ```

2. Create environment variables for Supabase:

   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`

3. Run development server:

   ```bash
   bun run dev
   ```

## Scripts

- `bun run dev` — start the Vite development server
- `bun run build` — build the app for production
- `bun run build:dev` — build in development mode
- `bun run preview` — preview the production build
- `bun run lint` — run ESLint
- `bun run format` — run Prettier

## Project Structure

- `src/` — application source code
- `src/routes/` — page routes and views
- `src/integrations/supabase/` — Supabase client and generated types
- `src/lib/` — game logic and utility functions
- `src/components/` — UI components
- `vite.config.ts` — project Vite configuration

## Notes

- The project is configured to use TanStack Start's Lovable wrapper.
- Supabase row-level security is configured via migrations in `supabase/migrations/`.
- Leaderboards load profile usernames in a separate query to avoid invalid Supabase join syntax.
