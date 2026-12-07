import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

/**
 * Service-role client: bypasses row level security. Use only after checking who the caller is,
 * and only in server code (this file is under lib/server and imports "server-only").
 */
export function adminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(publicEnv.supabaseUrl(), key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function enqueue(type: string, payload: Record<string, unknown>, dedupeKey?: string) {
  const { data, error } = await adminClient().rpc("enqueue", {
    p_type: type,
    p_payload: payload,
    p_dedupe_key: dedupeKey ?? null,
  });
  if (error) throw error;
  return data as string;
}
