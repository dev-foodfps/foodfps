import { useEffect, useState } from "react";
import { useNavigate } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Review = Tables<"recording_reviews">;
type Ranked = Tables<"ranked_matches">;
type Kill = Tables<"kill_stats">;
type Offend = Tables<"offends">;

const isAutoClick = (o: Offend) => /auto ?clicker/i.test(o.reason ?? "");
const when = (s: string) => new Date(s).toLocaleString();

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <Card className="p-3"><div className="text-xs text-muted-foreground">{label}</div><div className="text-xl font-bold">{value}</div></Card>
);

const Dashboard = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Tables<"profiles"> | null>(null);
  const [ranked, setRanked] = useState<Ranked[]>([]);
  const [kills, setKills] = useState<Kill[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [offends, setOffends] = useState<Offend[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) { navigate("/auth"); return; }
    const id = user.id;
    Promise.all([
      supabase.from("profiles").select("*").eq("user_id", id).maybeSingle(),
      supabase.from("ranked_matches").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
      supabase.from("kill_stats").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
      supabase.from("recording_reviews").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
      supabase.from("offends").select("*").eq("offender_id", id).order("created_at", { ascending: false }),
    ]).then(([p, r, k, rv, o]) => {
      const err = [p, r, k, rv, o].find(x => x.error)?.error;
      if (err) setError(err.message);
      setProfile(p.data ?? null); setRanked(r.data ?? []); setKills(k.data ?? []);
      setReviews(rv.data ?? []); setOffends(o.data ?? []);
    });
  }, [user, loading, navigate]);

  const totalKills = kills.reduce((a, k) => a + k.kills, 0);
  const totalDeaths = kills.reduce((a, k) => a + k.deaths, 0);
  const wins = ranked.filter(m => m.victory).length;
  const autoClick = offends.filter(isAutoClick);

  return (
    <main className="min-h-screen bg-background text-foreground p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => navigate("/")}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
          <h1 className="text-2xl font-bold">My Dashboard{profile ? ` · ${profile.username}` : ""}</h1>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}

        <section className="space-y-2">
          <h2 className="font-bold">Stats</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <Stat label="Total score" value={(profile?.total_score ?? 0).toLocaleString()} />
            <Stat label="Ranked rank" value={profile?.ranked_rank ? `${profile.ranked_rank} ${profile.ranked_tier ?? ""}` : "Unranked"} />
            <Stat label="Kills / Deaths" value={`${totalKills} / ${totalDeaths}`} />
            <Stat label="K/D" value={totalDeaths ? (totalKills / totalDeaths).toFixed(2) : totalKills} />
            <Stat label="Ranked wins" value={`${wins} / ${ranked.length}`} />
            <Stat label="Boss level" value={profile?.boss_level ?? 0} />
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="font-bold flex items-center gap-2"><AlertTriangle className="w-4 h-4" />Auto-clicker warnings</h2>
          {autoClick.length === 0 ? <p className="text-sm text-muted-foreground">No auto-clicker warnings. Nice!</p> : (
            <>
              <p className="text-sm">{autoClick.length} warning{autoClick.length === 1 ? "" : "s"}. A second anti-cheat warning results in a 14-day ban.</p>
              {autoClick.map(o => <Card key={o.id} className="p-2 text-sm flex justify-between gap-2"><span>{o.reason}</span><span className="text-muted-foreground">{when(o.created_at)}</span></Card>)}
            </>
          )}
          {offends.length > autoClick.length && <p className="text-xs text-muted-foreground">Other warnings on your account: {offends.length - autoClick.length}</p>}
        </section>

        <section className="space-y-2">
          <h2 className="font-bold">Match reviews</h2>
          {reviews.length === 0 ? <p className="text-sm text-muted-foreground">No match reviews yet. Reviews appear about 20 minutes after a match ends.</p> :
            reviews.map(r => (
              <Card key={r.id} className="p-3 space-y-1">
                <div className="flex justify-between gap-2 flex-wrap text-sm">
                  <span className="font-bold">{r.game_mode ?? "Match"} <span className="font-normal text-muted-foreground">· {when(r.ended_at ?? r.created_at)}</span></span>
                  <Badge variant={r.verdict === "likely_cheating" ? "destructive" : r.verdict === "suspicious" ? "secondary" : "outline"}>
                    {r.status === "pending" ? "Reviewing…" : r.status === "failed" ? "Review failed" : r.verdict === "likely_cheating" ? "Likely cheating" : r.verdict === "suspicious" ? "Suspicious" : "Clean"}
                  </Badge>
                </div>
                {r.summary && <p className="text-sm">{r.summary}</p>}
              </Card>
            ))}
        </section>

        <section className="space-y-2">
          <h2 className="font-bold">Recent matches</h2>
          {ranked.length === 0 && kills.length === 0 ? <p className="text-sm text-muted-foreground">No matches yet.</p> : (
            <div className="space-y-1">
              {ranked.map(m => <Card key={m.id} className="p-2 text-sm flex justify-between gap-2"><span>Ranked · {m.victory ? "Victory" : "Defeat"} · {m.waves_completed} waves · {m.enemies_killed} kills{m.rank_earned ? ` · ${m.rank_earned} ${m.tier_earned ?? ""}` : ""}</span><span className="text-muted-foreground">{when(m.created_at)}</span></Card>)}
              {kills.map(k => <Card key={k.id} className="p-2 text-sm flex justify-between gap-2"><span>Match · {k.kills} kills · {k.deaths} deaths</span><span className="text-muted-foreground">{when(k.created_at)}</span></Card>)}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default Dashboard;
