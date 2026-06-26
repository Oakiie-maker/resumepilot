import { createBrowserClient } from "@supabase/ssr";

// Safe to use in client components - uses the public anon key, which
// Supabase's Row Level Security policies (see supabase/schema.sql) restrict
// to only the calling user's own rows.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}
