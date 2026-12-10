import { createClient, SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

// Guard: createClient throws when url is empty (happens during static prerender)
export const supabase: SupabaseClient = url
  ? createClient(url, key)
  : (null as unknown as SupabaseClient);
