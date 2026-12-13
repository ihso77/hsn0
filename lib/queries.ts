import {
  createAdminSupabaseClient,
  isAdminSupabaseConfigured,
  createServerSupabaseClient,
} from "@/lib/supabase/server";

type QueryResult<T> = { data: T | null; error: any };

function clientOrNull() {
  const c = createServerSupabaseClient();
  return c;
}

export async function getSeries(): Promise<QueryResult<any>> {
  const supabase = clientOrNull();
  if (!supabase) return { data: null, error: "supabase_not_configured" };
  const { data, error } = await supabase
    .from("series")
    .select("*")
    .eq("title", "FROM")
    .single();
  return { data, error: error ?? null };
}

export async function getSeasons(seriesId: string): Promise<QueryResult<any[]>> {
  const supabase = clientOrNull();
  if (!supabase) return { data: [], error: "supabase_not_configured" };
  const { data, error } = await supabase
    .from("seasons")
    .select("*")
    .eq("series_id", seriesId)
    .order("season_number", { ascending: true });
  return { data: data || [], error: error ?? null };
}

export async function getEpisodesBySeason(seasonId: string): Promise<QueryResult<any[]>> {
  if (!isAdminSupabaseConfigured()) {
    return { data: [], error: "supabase_not_configured" };
  }
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("episodes")
    .select(`*, video_assets (is_available), episode_markers (*)`)
    .eq("season_id", seasonId)
    .order("episode_number", { ascending: true });
  return { data: data || [], error: error ?? null };
}

export async function getEpisode(episodeId: string): Promise<QueryResult<any>> {
  const supabase = clientOrNull();
  if (!supabase) return { data: null, error: "supabase_not_configured" };
  const { data, error } = await supabase
    .from("episodes")
    .select(
      `*, seasons!inner (season_number, series_id), video_assets (*), episode_markers (*)`
    )
    .eq("id", episodeId)
    .single();
  return { data, error: error ?? null };
}

export async function getNextEpisode(seasonId: string, episodeNumber: number): Promise<QueryResult<any>> {
  const supabase = clientOrNull();
  if (!supabase) return { data: null, error: "supabase_not_configured" };
  const { data, error } = await supabase
    .from("episodes")
    .select("*, video_assets (*)")
    .eq("season_id", seasonId)
    .gt("episode_number", episodeNumber)
    .order("episode_number", { ascending: true })
    .limit(1)
    .maybeSingle();
  return { data, error: error ?? null };
}

export async function getPreviousEpisode(seasonId: string, episodeNumber: number): Promise<QueryResult<any>> {
  const supabase = clientOrNull();
  if (!supabase) return { data: null, error: "supabase_not_configured" };
  const { data, error } = await supabase
    .from("episodes")
    .select("*, video_assets (*)")
    .eq("season_id", seasonId)
    .lt("episode_number", episodeNumber)
    .order("episode_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  return { data, error: error ?? null };
}

export async function getWatchProgress(userId: string): Promise<QueryResult<any[]>> {
  const supabase = clientOrNull();
  if (!supabase) return { data: [], error: "supabase_not_configured" };
  const { data, error } = await supabase
    .from("watch_progress")
    .select(`*, episodes!inner (*)`)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  return { data: data || [], error: error ?? null };
}

export async function getProfile(userId: string): Promise<QueryResult<any>> {
  const supabase = clientOrNull();
  if (!supabase) return { data: null, error: "supabase_not_configured" };
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();
  return { data, error: null };
}
