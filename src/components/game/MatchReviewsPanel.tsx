import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Review = Tables<"recording_reviews">;

const verdictVariant = (v: string | null) =>
  v === "likely_cheating" ? "destructive" : v === "suspicious" ? "secondary" : "outline";
const verdictLabel = (r: Review) =>
  r.status === "pending" ? "Reviewing…" : r.status === "failed" ? "Review failed" :
  r.verdict === "likely_cheating" ? "Likely cheating" : r.verdict === "suspicious" ? "Suspicious" : "Clean";

export const MatchReviewsPanel = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("recording_reviews").select("*").order("created_at", { ascending: false }).limit(100);
    const s = search.trim().replace(/[%_]/g, "");
    if (s) q = q.ilike("username", `%${s}%`);
    const { data, error } = await q;
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    setReviews(data ?? []);
  }, [search]);

  useEffect(() => { load(); }, [load]);

  const reviewPending = async () => {
    setRunning(true);
    const { data, error } = await supabase.functions.invoke("review-recordings", { body: { action: "review_pending" } });
    setRunning(false);
    if (error) { toast.error("Could not review waiting matches"); return; }
    const n = Object.keys((data as { results?: Record<string, string> })?.results ?? {}).length;
    toast.success(n ? `Reviewed ${n} finished match${n === 1 ? "" : "es"}` : "No finished matches are waiting");
    load();
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Each finished match is summarized and checked for cheating by AI, then its raw footage is deleted. If a review fails, the footage is kept. AI verdicts are advice only and never ban anyone.
      </p>
      <div className="flex gap-2 flex-wrap">
        <Input placeholder="Search by username..." value={search} onChange={e => setSearch(e.target.value)} className="max-w-xs" />
        <Button size="sm" variant="outline" onClick={load} disabled={loading}><RefreshCw className="w-4 h-4" /></Button>
        <Button size="sm" onClick={reviewPending} disabled={running}><Sparkles className="w-4 h-4 mr-1" />{running ? "Reviewing…" : "Review waiting matches"}</Button>
      </div>
      {reviews.length === 0 && !loading && <p className="text-sm text-muted-foreground">No match reviews yet.</p>}
      {reviews.map(r => (
        <Card key={r.id} className="p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-sm font-bold">{r.username} <span className="font-normal text-muted-foreground">· {r.game_mode ?? "unknown mode"} · {new Date(r.ended_at ?? r.created_at).toLocaleString()}</span></div>
            <Badge variant={verdictVariant(r.verdict)}>{verdictLabel(r)}{r.status === "completed" && r.confidence != null ? ` · ${r.confidence}%` : ""}</Badge>
          </div>
          {r.summary && <p className="text-sm">{r.summary}</p>}
          {Array.isArray(r.findings) && r.findings.length > 0 && (
            <ul className="text-xs list-disc pl-5 text-muted-foreground">{(r.findings as string[]).map((f, i) => <li key={i}>{f}</li>)}</ul>
          )}
          {r.status === "failed" && r.error && <p className="text-xs text-destructive">{r.error}</p>}
          <p className="text-xs text-muted-foreground">
            {Math.round(r.duration_seconds / 60 * 10) / 10} min · {r.recording_count} pieces · {r.raw_deleted_at ? "footage deleted" : "footage kept"}
          </p>
        </Card>
      ))}
    </div>
  );
};
