export interface Profile {
  id: string;
  display_name: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
}

export interface Series {
  id: string;
  title: string;
  description: string;
  poster_url: string | null;
  backdrop_url: string | null;
  release_year: number | null;
}

export interface Season {
  id: string;
  series_id: string;
  season_number: number;
  name: string;
}

export interface Episode {
  id: string;
  season_id: string;
  episode_number: number;
  title: string | null;
  description: string | null;
  duration_seconds: number | null;
  thumbnail_url: string | null;
  created_at: string;
  // Populated by queries
  season?: Season;
  video_assets?: VideoAsset[];
  watch_progress?: WatchProgress;
}

export interface VideoAsset {
  id: string;
  episode_id: string;
  r2_object_key: string;
  file_size: number;
  format: string;
  resolution: string;
  video_codec: string | null;
  audio_codec: string | null;
  is_available: boolean;
}

export interface WatchProgress {
  id: string;
  user_id: string;
  episode_id: string;
  position_seconds: number;
  duration_seconds: number;
  completed: boolean;
  updated_at: string;
}

export interface EpisodeMarker {
  id: string;
  episode_id: string;
  recap_start_seconds: number | null;
  recap_end_seconds: number | null;
  intro_start_seconds: number | null;
  intro_end_seconds: number | null;
  detection_confidence: number | null;
  is_verified: boolean;
}

export interface ContinueWatchItem extends Episode {
  position_seconds: number;
  duration_seconds: number;
  completed: boolean;
  last_watched: string;
}

export interface SignUpForm {
  display_name: string;
  email: string;
  password: string;
}

export interface SignInForm {
  email: string;
  password: string;
}
