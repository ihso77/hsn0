import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { fetchWithTimeout } from "@/lib/supabase/fetch-with-timeout";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

/**
 * Server-side Supabase client using cookies.
 * Use this inside Server Components and Server Actions.
 * Only the anon key is used — RLS enforces data access.
 */
export function createServerSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    global: { fetch: fetchWithTimeout },
    cookies: {
      get(name: string) {
        return cookies()
          .then((store) => store.get(name)?.value)
          .catch(() => undefined);
      },
      remove(name: string, options: CookieOptions) {
        cookies()
          .then((store) => store.set(name, "", { ...options, maxAge: 0 }))
          .catch(() => {});
      },
      set(name: string, value: string, options: CookieOptions) {
        cookies()
          .then((store) => store.set(name, value, { ...options }))
          .catch(() => {});
      },
    },
  });
}

/**
 * Server-side Supabase client using the service role key.
 * ONLY for trusted server-side operations that must bypass RLS.
 * Never expose this to the browser.
 */
export function createAdminSupabaseClient() {
  const config = getAdminSupabaseConfig();
  if (!config) {
    throw new Error(
      "Set NEXT_PUBLIC_SUPABASE_URL and replace the SUPABASE_SERVICE_ROLE_KEY placeholder in .env.local"
    );
  }
  return createSupabaseClient(config.url, config.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: fetchWithTimeout },
  });
}

export function isAdminSupabaseConfigured() {
  return getAdminSupabaseConfig() !== null;
}

function getAdminSupabaseConfig() {
  if (
    !supabaseUrl ||
    !serviceRoleKey ||
    serviceRoleKey === "your-service-role-key"
  ) {
    return null;
  }
  return { url: supabaseUrl, serviceRoleKey };
}
