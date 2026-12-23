import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, RefreshCw, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { evidenceMetrics } from "@/lib/susEvidence";
import type { SusEvent } from "@/lib/susRules";
import { toast } from "sonner";
type Player={user_id:string;username:string};
type Evidence={id:string;user_id:string;game_mode:string;created_at:string;flags:unknown;events:unknown;status:string;verdict:string|null;confidence:number|null;reasoning:string|null;source:string;error:string|null;banned_at:string|null;verified_at:string|null;verification_notes:string|null;supporting_review_id:string|null};
type Review={id:string;game_mode:string;created_at:string;summary:string|null;verdict:string|null};
export function SusPanel(){
  const [query,setQuery]=useState("");const [players,setPlayers]=useState<Player[]>([]);
  const [selected,setSelected]=useState<Player|null>(null);const [watching,setWatching]=useState(false);
  const [evidence,setEvidence]=useState<Evidence[]>([]);const [reviews,setReviews]=useState<Review[]>([]);
  const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(false);const [error,setError]=useState("");
  const [filter,setFilter]=useState("all");const [confirm,setConfirm]=useState<string|null>(null);
  const [reviewId,setReviewId]=useState("");const [notes,setNotes]=useState("");
  const generation=useRef(0);
  const search=async()=>{
    if(query.trim().length<2)return;
    setBusy(true);setError("");
    const {data,error}=await supabase.from("profiles").select("user_id,username").ilike("username",`%${query.trim().replace(/[%_]/g,"")}%`).limit(20);
    if(error)setError(error.message);else {setPlayers(data??[]);if(!data?.length)setError("No players found");}setBusy(false);
  };
  const refresh=useCallback(async()=>{
    const request=++generation.current;
    setLoading(true);
    const rowsQuery=supabase.from("sus_evidence").select("id,user_id,game_mode,created_at,flags,events,status,verdict,confidence,reasoning,source,error,banned_at,verified_at,verification_notes,supporting_review_id").order("created_at",{ascending:false}).limit(30);
    const [watch,rows,reviewRows]=await Promise.all([
      selected ? supabase.from("sus_watches").select("enabled").eq("user_id",selected.user_id).maybeSingle() : Promise.resolve({data:null,error:null}),
      selected ? rowsQuery.eq("user_id",selected.user_id) : rowsQuery,
      selected ? supabase.from("recording_reviews").select("id,game_mode,created_at,summary,verdict").eq("user_id",selected.user_id).eq("status","reviewed").order("created_at",{ascending:false}).limit(50) : Promise.resolve({data:[],error:null}),
    ]);
    if(request!==generation.current)return;
    setLoading(false);
    if(watch.error||rows.error||reviewRows.error){setError(watch.error?.message??rows.error?.message??reviewRows.error?.message??"Unable to load evidence");return;}
    setWatching(watch.data?.enabled===true);setEvidence(rows.data??[]);setReviews((reviewRows.data??[]) as Review[]);setError("");
  },[selected]);
  useEffect(()=>{void refresh();const t=setInterval(()=>void refresh(),30_000);return()=>{++generation.current;clearInterval(t);};},[refresh]);
  const toggle=async()=>{if(!selected||busy)return;setBusy(true);const {error}=await supabase.rpc("sus_set_watch",{_user_id:selected.user_id,_enabled:!watching});if(error)toast.error(error.message);else {setWatching(!watching);toast.success(watching?"Monitoring stopped":"Monitoring started");}setBusy(false);};
  const retry=async(id:string)=>{
    setBusy(true);
    try {const {error}=await supabase.functions.invoke("sus-review",{body:{action:"retry",evidence_id:id}});if(error)toast.error("AI review unavailable; evidence remains saved");else toast.success("AI review saved");await refresh();} finally {setBusy(false);}
  };
  const verify=async(id:string)=>{
    if(!reviewId||notes.trim().length<30||busy)return;
    setBusy(true);
    try {const {data,error}=await supabase.rpc("sus_verify_evidence",{_evidence_id:id,_review_id:reviewId,_notes:notes.trim()});if(error)toast.error(error.message);else if(data){toast.success("Verified ban applied for 14 days");setConfirm(null);setNotes("");setReviewId("");}await refresh();}finally{setBusy(false);}
  };
  const visible=evidence.filter(e=>filter==="all"||(filter==="flagged"&&Array.isArray(e.flags)&&e.flags.length>0)||(filter==="banned"&&e.status==="banned")||(filter==="waiting"&&(e.status==="failed"||e.status==="pending")));
  return <div className="space-y-4">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldAlert className="h-5 w-5 text-primary"/>Sus</h2>
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();void search();}}><Input aria-label="Find Sus player" placeholder="Player username" value={query} maxLength={50} onChange={e=>setQuery(e.target.value)}/><Button type="submit" size="icon" disabled={busy||query.trim().length<2} aria-label="Search players"><Search className="h-4 w-4"/></Button></form>
    <div className="flex flex-wrap gap-2"><Button variant={!selected?"default":"outline"} onClick={()=>{setSelected(null);setConfirm(null);}}>Recent evidence</Button>{players.map(p=><Button key={p.user_id} variant={selected?.user_id===p.user_id?"default":"outline"} disabled={busy} onClick={()=>{setSelected(p);setEvidence([]);setWatching(false);setConfirm(null);}}>{p.username}</Button>)}</div>
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"><strong>{selected?.username??"All players"}</strong><div className="flex gap-2">{selected&&<Button variant={watching?"default":"outline"} disabled={busy} onClick={()=>void toggle()}><Eye className="mr-2 h-4 w-4"/>{watching?"Monitoring ON":"Start monitoring"}</Button>}<Button variant="ghost" size="icon" disabled={loading} aria-label="Refresh Sus evidence" onClick={()=>void refresh()}><RefreshCw className="h-4 w-4"/></Button></div></div>
    <div className="flex flex-wrap gap-2">{[["all","All"],["flagged","Flags"],["waiting","Waiting / failed"],["banned","Verified bans"]].map(([value,label])=><Button key={value} variant={filter===value?"default":"outline"} size="sm" onClick={()=>setFilter(value!)}>{label}</Button>)}</div>
    {loading&&evidence.length===0?<p role="status" className="text-sm text-muted-foreground">Loading evidence…</p>:visible.length===0?<p className="text-sm text-muted-foreground">No evidence in this view.</p>:visible.map(e=>{
      const events=Array.isArray(e.events)?e.events as SusEvent[]:[];
      const metrics=evidenceMetrics(events);
      const supporting=reviews.filter(r=>r.game_mode===e.game_mode);
      const chosen=supporting.find(r=>r.id===reviewId);
      return <article key={e.id} className="space-y-3 border-b border-border py-4">
        <div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{e.game_mode} · {e.status==="banned"?"Banned":e.verdict??e.status}</strong><time className="text-muted-foreground">{new Date(e.created_at).toLocaleString()}</time></div>
        {!selected&&<p className="break-all text-xs text-muted-foreground">Player ID: {e.user_id}</p>}
        <p className="text-xs text-muted-foreground">{e.verified_at?"Owner-verified evidence":"Unverified input report"}{e.confidence!==null?` · AI confidence ${e.confidence}%`:""}</p>
        {Array.isArray(e.flags)&&e.flags.map((flag,i)=><p className="text-sm text-destructive" key={i}>{String(flag)}</p>)}
        <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4"><div><dt className="text-muted-foreground">Clicks</dt><dd>{metrics.clicks}</dd></div><div><dt className="text-muted-foreground">Mean CPS</dt><dd>{metrics.cps?.toFixed(2)??"—"}</dd></div><div><dt className="text-muted-foreground">Timing variation</dt><dd>{metrics.variation!==null?`${metrics.variation.toFixed(2)}%`:"—"}</dd></div><div><dt className="text-muted-foreground">Keys / positions</dt><dd>{metrics.keys} / {metrics.movement}</dd></div></dl>
        <div><h3 className="text-sm font-semibold">AI reasoning</h3><p className="whitespace-pre-wrap break-words text-sm">{e.reasoning??e.error??"AI review pending"}</p></div>
        <details><summary className="cursor-pointer text-sm">Input timeline ({events.length})</summary><div className="max-h-48 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th>Time (ms)</th><th>Action</th><th>Key / position</th></tr></thead><tbody>{events.map((event,i)=><tr key={i}><td>{event.t.toFixed(1)}</td><td>{event.kind}</td><td>{event.key??(event.x!==undefined?`${event.x.toFixed(1)}, ${event.y?.toFixed(1)??"—"}`:"—")}</td></tr>)}</tbody></table></div></details>
        {e.banned_at&&<div className="text-sm"><p className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-primary"/>Verified 14-day ban · {new Date(e.banned_at).toLocaleString()}</p><p className="whitespace-pre-wrap break-words">{e.verification_notes}</p><p className="text-xs text-muted-foreground">Supporting review: {e.supporting_review_id}</p></div>}
        {e.status==="failed"&&<Button variant="outline" disabled={busy} onClick={()=>void retry(e.id)}><RefreshCw className="mr-2 h-4 w-4"/>Retry AI review</Button>}
        {selected&&e.status==="reviewed"&&Array.isArray(e.flags)&&e.flags.length>0&&<Button variant="outline" disabled={busy} onClick={()=>{setConfirm(confirm===e.id?null:e.id);setReviewId("");setNotes("");}}><ShieldCheck className="mr-2 h-4 w-4"/>Verify evidence</Button>}
        {confirm===e.id&&<div className="space-y-3 border-l-2 border-destructive pl-3"><h3 className="font-semibold text-sm">Confirm cheating · immediate 14-day ban</h3><Select value={reviewId} onValueChange={setReviewId}><SelectTrigger aria-label="Supporting match review"><SelectValue placeholder="Choose supporting match review"/></SelectTrigger><SelectContent>{supporting.map(r=><SelectItem value={r.id} key={r.id}>{new Date(r.created_at).toLocaleString()} · {r.verdict}</SelectItem>)}</SelectContent></Select>{supporting.length===0&&<p className="text-sm text-muted-foreground">No saved reviews for this player and mode.</p>}{chosen&&<p className="whitespace-pre-wrap break-words text-sm">{chosen.summary}</p>}<Textarea aria-label="Verification reasoning" placeholder="Describe the independently confirmed evidence, not just AI suspicion" value={notes} maxLength={2000} onChange={event=>setNotes(event.target.value)}/><p className="text-xs text-muted-foreground">{notes.trim().length}/30 minimum characters · Longer or permanent bans remain in place.</p><div className="flex gap-2"><Button variant="destructive" disabled={busy||!reviewId||notes.trim().length<30} onClick={()=>void verify(e.id)}>Confirm & ban 14 days</Button><Button variant="ghost" disabled={busy} onClick={()=>setConfirm(null)}>Cancel</Button></div></div>}
      </article>;
    })}
  </div>;
}
