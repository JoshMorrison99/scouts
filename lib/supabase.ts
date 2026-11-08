import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import config from "./supabase-config.json";

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || config.url;
const publishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || config.publishableKey;
let client: SupabaseClient | undefined;
export function getSupabase() {
  return (client ??= createClient(supabaseUrl, publishableKey, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }));
}

export type MemberRole = "pending" | "member" | "admin" | "disabled";
export type Profile = {
  id: string;
  email: string;
  name: string;
  role: MemberRole;
  created_at: string;
};

export function friendlyError(error: unknown) {
  const message =
    error && typeof error === "object" && "message" in error
      ? String(error.message)
      : "The request could not be completed.";
  if (/duplicate key|unique constraint/i.test(message))
    return "An inventory number or item name is already in use. Refresh the inventory and choose a different number or name.";
  if (/Failed to fetch|NetworkError|fetch failed/i.test(message))
    return "Cannot reach the database. Check your connection, then refresh before trying again.";
  return message;
}
