import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_CONFIG } from "../config.js";

let client = null;

export function getSupabaseClient() {
  if (client) return client;
  const hasRealConfig =
    SUPABASE_CONFIG?.url &&
    !SUPABASE_CONFIG.url.includes("YOUR-PROJECT") &&
    SUPABASE_CONFIG?.anonKey &&
    !SUPABASE_CONFIG.anonKey.includes("YOUR_SUPABASE_ANON_KEY");

  if (!hasRealConfig) return null;
  client = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
  return client;
}

export async function requireBossSession() {
  const supabase = getSupabaseClient();
  if (!supabase) return { allowed: false, reason: "missing_config" };

  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session) return { allowed: false, reason: "no_session" };

  const { data, error: rpcError } = await supabase.rpc("is_uns_boss");
  if (rpcError) return { allowed: false, reason: "rpc_error" };

  return { allowed: Boolean(data), reason: data ? "boss_ok" : "not_boss" };
}

export async function signInWithEmail(email, password) {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: "Weka SUPABASE_URL na SUPABASE_ANON_KEY kwenye config.js." };
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, error: error.message };
  return { ok: true, session: data.session };
}

export async function signOutBoss() {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function fetchPricingTiers() {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from("pricing_tiers").select("*").order("price_tzs", { ascending: true });
  if (error) return [];
  return data || [];
}

export async function upsertPricingTier(tier) {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: "Supabase haijaunganishwa." };
  const { error } = await supabase.from("pricing_tiers").upsert(tier);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function fetchAuditLogs() {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(50);
  if (error) return [];
  return data || [];
}
