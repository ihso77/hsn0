-- ============================================================================
-- HSN — FROM Streaming Platform
-- supabase/setup.sql
--
-- Run this file manually in Supabase SQL Editor.
-- Creates all tables, relationships, indexes, triggers, and Row Level Security
-- (RLS) policies required by the HSN application.
--
-- Tables:
--   profiles          - user profiles (display_name, email, avatar_url)
--   series            - TV series (FROM) with unique slug
--   seasons           - seasons of a series
--   episodes          - episodes of a season
--   video_assets      - R2 video file metadata per episode
--   watch_progress    - per-user watch progress (position, duration, completed)
--   episode_markers   - intro/recap timestamp ranges per episode
--
-- Security:
--   series/seasons/episodes       : publicly readable if published
--   video_assets                  : NO public access to r2_object_key
--                                     (server-side signed URLs only)
--   profiles/watch_progress       : owner-only read/write
--   episode_markers               : publicly readable if episode published
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Extensions
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Helper function: auto-update updated_at columns
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 2. Helper function: auto-create profile on new user registration
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    display_name,
    email,
    avatar_url,
    created_at
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url',
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------------------------------------------------------------
-- 3. profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. series (with unique slug to prevent duplicate FROM records)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.series (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  poster_url TEXT,
  backdrop_url TEXT,
  release_year INTEGER,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. seasons
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id UUID NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL,
  name TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (series_id, season_number)
);

-- ----------------------------------------------------------------------------
-- 6. episodes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  episode_number INTEGER NOT NULL,
  title TEXT,
  description TEXT,
  duration_seconds INTEGER,
  thumbnail_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (season_id, episode_number)
);

-- ----------------------------------------------------------------------------
-- 7. video_assets (r2_object_key is PRIVATE — no public SELECT)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.video_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  episode_id UUID NOT NULL REFERENCES public.episodes(id) ON DELETE CASCADE,
  r2_object_key TEXT NOT NULL,
  original_filename TEXT,
  file_size BIGINT NOT NULL,
  format TEXT NOT NULL,
  resolution TEXT NOT NULL,
  video_codec TEXT,
  audio_codec TEXT,
  checksum_sha256 TEXT,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. watch_progress (owner-only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.watch_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  episode_id UUID NOT NULL REFERENCES public.episodes(id) ON DELETE CASCADE,
  position_seconds INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, episode_id)
);

-- ----------------------------------------------------------------------------
-- 9. episode_markers (intro/recap detection)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.episode_markers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  episode_id UUID NOT NULL REFERENCES public.episodes(id) ON DELETE CASCADE,
  recap_start_seconds INTEGER,
  recap_end_seconds INTEGER,
  intro_start_seconds INTEGER,
  intro_end_seconds INTEGER,
  detection_confidence DOUBLE PRECISION,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (episode_id)
);

-- ----------------------------------------------------------------------------
-- 10. Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_id ON public.profiles(id);
CREATE INDEX IF NOT EXISTS idx_series_slug ON public.series(slug);
CREATE INDEX IF NOT EXISTS idx_series_title ON public.series(title);
CREATE INDEX IF NOT EXISTS idx_series_published ON public.series(is_published);
CREATE INDEX IF NOT EXISTS idx_seasons_series_id ON public.seasons(series_id);
CREATE INDEX IF NOT EXISTS idx_seasons_series_number ON public.seasons(series_id, season_number);
CREATE INDEX IF NOT EXISTS idx_seasons_published ON public.seasons(is_published);
CREATE INDEX IF NOT EXISTS idx_episodes_season_id ON public.episodes(season_id);
CREATE INDEX IF NOT EXISTS idx_episodes_season_number ON public.episodes(season_id, episode_number);
CREATE INDEX IF NOT EXISTS idx_episodes_published ON public.episodes(is_published);
CREATE INDEX IF NOT EXISTS idx_video_assets_episode_id ON public.video_assets(episode_id);
CREATE INDEX IF NOT EXISTS idx_video_assets_available ON public.video_assets(is_available);
CREATE INDEX IF NOT EXISTS idx_watch_progress_user_id ON public.watch_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_watch_progress_episode_id ON public.watch_progress(episode_id);
CREATE INDEX IF NOT EXISTS idx_watch_progress_user_episode ON public.watch_progress(user_id, episode_id);
CREATE INDEX IF NOT EXISTS idx_episode_markers_episode_id ON public.episode_markers(episode_id);

-- ----------------------------------------------------------------------------
-- 11. updated_at triggers (idempotent: drop if exists, then create)
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS update_series_updated_at ON public.series;
CREATE TRIGGER update_series_updated_at
  BEFORE UPDATE ON public.series
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_seasons_updated_at ON public.seasons;
CREATE TRIGGER update_seasons_updated_at
  BEFORE UPDATE ON public.seasons
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_episodes_updated_at ON public.episodes;
CREATE TRIGGER update_episodes_updated_at
  BEFORE UPDATE ON public.episodes
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_video_assets_updated_at ON public.video_assets;
CREATE TRIGGER update_video_assets_updated_at
  BEFORE UPDATE ON public.video_assets
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_watch_progress_updated_at ON public.watch_progress;
CREATE TRIGGER update_watch_progress_updated_at
  BEFORE UPDATE ON public.watch_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_episode_markers_updated_at ON public.episode_markers;
CREATE TRIGGER update_episode_markers_updated_at
  BEFORE UPDATE ON public.episode_markers
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- ----------------------------------------------------------------------------
-- 12. Auto-create profile trigger on auth.users insert
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 13. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watch_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episode_markers ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 14. Policies: profiles (owner only)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 15. Policies: series (public read if published)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published series" ON public.series;
CREATE POLICY "Public can view published series"
  ON public.series FOR SELECT
  USING (is_published = TRUE);

-- ----------------------------------------------------------------------------
-- 16. Policies: seasons (public read if published and series published)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published seasons" ON public.seasons;
CREATE POLICY "Public can view published seasons"
  ON public.seasons FOR SELECT
  USING (
    is_published = TRUE
    AND EXISTS (
      SELECT 1 FROM public.series s
      WHERE s.id = seasons.series_id AND s.is_published = TRUE
    )
  );

-- ----------------------------------------------------------------------------
-- 17. Policies: episodes (public read if published and season/series published)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published episodes" ON public.episodes;
CREATE POLICY "Public can view published episodes"
  ON public.episodes FOR SELECT
  USING (
    is_published = TRUE
    AND EXISTS (
      SELECT 1 FROM public.seasons sn
      JOIN public.series s ON s.id = sn.series_id
      WHERE sn.id = episodes.season_id
        AND sn.is_published = TRUE
        AND s.is_published = TRUE
    )
  );

-- ----------------------------------------------------------------------------
-- 18. Policies: video_assets (NO public access to r2_object_key)
--     Anonymous/authenticated users CANNOT read video_assets directly.
--     Server-side signed-URL API uses service-role key to bypass RLS.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view available video assets" ON public.video_assets;
-- Intentionally NO public SELECT policy on video_assets.
-- The r2_object_key is never exposed to the browser.
-- Service role (server-side) can read/write all rows.

-- ----------------------------------------------------------------------------
-- 19. Policies: watch_progress (owner only)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can view their own watch progress" ON public.watch_progress;
CREATE POLICY "Users can view their own watch progress"
  ON public.watch_progress FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own watch progress" ON public.watch_progress;
CREATE POLICY "Users can insert their own watch progress"
  ON public.watch_progress FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own watch progress" ON public.watch_progress;
CREATE POLICY "Users can update their own watch progress"
  ON public.watch_progress FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 20. Policies: episode_markers (public read if episode published)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published episode markers" ON public.episode_markers;
CREATE POLICY "Public can view published episode markers"
  ON public.episode_markers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.episodes e
      JOIN public.seasons sn ON sn.id = e.season_id
      JOIN public.series s ON s.id = sn.series_id
      WHERE e.id = episode_markers.episode_id
        AND e.is_published = TRUE
        AND sn.is_published = TRUE
        AND s.is_published = TRUE
    )
  );

-- ----------------------------------------------------------------------------
-- 21. Seed: FROM series (slug prevents duplicates on re-run)
-- ----------------------------------------------------------------------------
INSERT INTO public.series (slug, title, description, release_year, is_published)
VALUES (
  'from',
  'FROM',
  'مدينة Bajo الأرض تغوص في الرعب. لا مخرج. لا سبيل للهرب. كائنات مخيفة تظهر ليلاً في مدينة محبوسة وسط الغابة.',
  2022,
  TRUE
)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  release_year = EXCLUDED.release_year,
  is_published = EXCLUDED.is_published,
  updated_at = NOW();

-- ============================================================================
-- End of supabase/setup.sql
-- ============================================================================
