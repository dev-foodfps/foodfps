import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Shooter1's own project is used ONLY for live broadcast/presence channels.
// Fill in its public address and publishable key (safe to ship in code).
export const SHOOTER1_REALTIME_URL = "https://govkzpjhtlxtjosqahnm.supabase.co";
export const SHOOTER1_REALTIME_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdvdmt6cGpodGx4dGpvc3FhaG5tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU1MDMxMzcsImV4cCI6MjA4MTA3OTEzN30.aj2e2tIFyveQWaHgkoib0lz34b75-wMA9CneLakRj7w";

let client: SupabaseClient | null = null;
export const isShooterRealtimeConfigured = () => Boolean(SHOOTER1_REALTIME_URL && SHOOTER1_REALTIME_PUBLISHABLE_KEY);
export function getShooterRealtime(): SupabaseClient | null {
  if (!isShooterRealtimeConfigured()) return null;
  client ??= createClient(SHOOTER1_REALTIME_URL, SHOOTER1_REALTIME_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false, storageKey: "shooter1-realtime" } });
  return client;
}
