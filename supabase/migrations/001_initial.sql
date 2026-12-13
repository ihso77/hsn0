-- HSN — FROM Streaming Platform
-- Supabase PostgreSQL schema migration
-- Run these against your Supabase project (SQL Editor).

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── profiles ──
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── series ──
CREATE TABLE series (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  poster_url TEXT,
  backdrop_url TEXT,
  release_year INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── seasons ──
CREATE TABLE seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id UUID NOT NULL REFERENCES series(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL,
  name TEXT,
  UNIQUE (series_id, season_number)
);

-- ── episodes ──
CREATE TABLE episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  episode_number INTEGER NOT NULL,
  title TEXT,
  description TEXT,
  duration_seconds INTEGER,
  thumbnail_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (season_id, episode_number)
);

-- ── video_assets ──
CREATE TABLE video_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  episode_id UUID NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  r2_object_key TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  format TEXT NOT NULL,
  resolution TEXT NOT NULL,
  video_codec TEXT,
  audio_codec TEXT,
  is_available BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── watch_progress ──
CREATE TABLE watch_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  episode_id UUID NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  position_seconds INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, episode_id)
);

-- ── episode_markers ──
CREATE TABLE episode_markers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  episode_id UUID NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  recap_start_seconds INTEGER,
  recap_end_seconds INTEGER,
  intro_start_seconds INTEGER,
  intro_end_seconds INTEGER,
  detection_confidence DOUBLE PRECISION,
  is_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (episode_id)
);

-- ── Indexes ──
CREATE INDEX idx_watch_progress_user_id ON watch_progress(user_id);
CREATE INDEX idx_watch_progress_episode_id ON watch_progress(episode_id);
CREATE INDEX idx_video_assets_episode_id ON video_assets(episode_id);
CREATE INDEX idx_episodes_season_id ON episodes(season_id);
CREATE INDEX idx_seasons_series_id ON seasons(series_id);
CREATE INDEX idx_episode_markers_episode_id ON episode_markers(episode_id);

-- ── Row Level Security ──
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE watch_progress ENABLE ROW LEVEL SECURITY;

-- Public read for series/seasons/episodes/video_assets (browsing for guests).
ALTER TABLE series ENABLE ROW LEVEL SECURITY;
ALTER TABLE seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE episode_markers ENABLE ROW LEVEL SECURITY;

-- ── Policies ──

-- Profiles: users can read/update their own profile only.
CREATE POLICY "Users can view their own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Watch progress: users can read/update their own progress only.
CREATE POLICY "Users can view their own watch progress" ON watch_progress
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own watch progress" ON watch_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own watch progress" ON watch_progress
  FOR UPDATE USING (auth.uid() = user_id);

-- Catalog: publicly readable (guests + users).
CREATE POLICY "Public read access to series" ON series FOR SELECT USING (true);
CREATE POLICY "Public read access to seasons" ON seasons FOR SELECT USING (true);
CREATE POLICY "Public read access to episodes" ON episodes FOR SELECT USING (true);
CREATE POLICY "Public read access to video assets" ON video_assets FOR SELECT USING (true);
CREATE POLICY "Public read access to episode markers" ON episode_markers FOR SELECT USING (true);

-- ── Seed: FROM series ──
INSERT INTO series (title, description, release_year, poster_url, backdrop_url)
VALUES (
  'FROM',
  'مدينة Bajo الأرض تغوص في الرعب. لا مخرج. لا سبيل للهرب. كائنات مخيفة تظهر ليلاً في مدينة محبوسة وسط الغابة.',
  2022,
  NULL,
  NULL
)
ON CONFLICT DO NOTHING;
