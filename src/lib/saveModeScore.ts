import { supabase } from "@/integrations/supabase/client";

/** Use the existing FoodFPS profile score path and retain its database protections. */
export async function saveModeScore(userId: string, points: number): Promise<number> {
  if (!userId || !Number.isSafeInteger(points) || points <= 0) throw new Error("Invalid score");
  const { data: profile, error: readError } = await supabase.from("profiles")
    .select("total_score").eq("user_id", userId).single();
  if (readError) throw readError;
  const expected = (profile.total_score ?? 0) + points;
  const { data: saved, error } = await supabase.from("profiles")
    .update({ total_score: expected }).eq("user_id", userId).select("total_score").single();
  if (error) throw error;
  if (saved.total_score !== expected) throw new Error("Score save was not accepted. Please try again.");
  return saved.total_score;
}