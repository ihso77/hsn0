"use client";

import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Client-side Supabase client for browser use.
 * Only the anon key is used — never expose service-role keys here.
 */
export function createBrowserSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) {
    // Return a client that gracefully surfaces missing config rather than crashing UI.
    return null;
  }
  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
