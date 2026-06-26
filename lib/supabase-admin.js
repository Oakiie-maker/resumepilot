import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// SERVER-ONLY. Uses the service_role key, which bypasses Row Level Security.
// Never import this file from a "use client" component or expose its output
// to the browser. Only used in app/api routes for the aggregation write path,
// where we deliberately need to write to aggregation_signals (which has no
// RLS policies granting anon/authenticated access by design).
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );
}
