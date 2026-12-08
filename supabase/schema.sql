-- =============================================================================
-- TripSplit — Supabase PostgreSQL Schema + Realtime + RLS
-- Run this SQL once in your Supabase SQL Editor before deploying.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.tripsplit_trips (
  id TEXT PRIMARY KEY,
  join_code TEXT UNIQUE NOT NULL,
  data JSONB NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast case-insensitive join code lookups
CREATE INDEX IF NOT EXISTS idx_tripsplit_trips_join_code_upper
  ON public.tripsplit_trips (UPPER(join_code));

-- Enable Row Level Security with collaborative group-link access policy
ALTER TABLE public.tripsplit_trips ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'tripsplit_trips'
      AND policyname = 'tripsplit_public_collab'
  ) THEN
    CREATE POLICY tripsplit_public_collab
      ON public.tripsplit_trips
      FOR ALL
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

-- Enable Supabase Realtime for live multi-user sync across devices
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'tripsplit_trips'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tripsplit_trips;
  END IF;
END $$;
