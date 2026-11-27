import { useCallback, useEffect, useState } from "react";
import { Eye, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
type Player={user_id:string;username:string};
type Evidence={id:string;game_mode:string;created_at:string;flags:unknown;status:string;verdict:string|null;reasoning:string|null;source:string;error:string|null};
export function SusPanel(){
  const [query,setQuery]=useState("");const [players,setPlayers]=useState<Player[]>([]);
  const [selected,setSelected]=useState<Player|null>(null);const [watching,setWatching]=useState(false);
  const [evidence,setEvidence]=useState<Evidence[]>([]);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  const search=async()=>{
    if(query.trim().length<2)return;
    setBusy(true);setError("");
    const {data,error}=await supabase.from("profiles").select("user_id,username").ilike("username",`%${query.trim().replace(/[%_]/g,"")}%`).limit(20);
    if(error)setError(error.message);else setPlayers(data??[]);setBusy(false);
  };
  const refresh=useCallback(async()=>{
    if(!selected)return;
    const [watch,rows]=await Promise.all([supabase.from("sus_watches").select("enabled").eq("user_id",selected.user_id).maybeSingle(),supabase.from("sus_evidence").select("id,game_mode,created_at,flags,status,verdict,reasoning,source,error").eq("user_id",selected.user_id).order("created_at",{ascending:false}).limit(30)]);
    if(watch.error||rows.error){setError(watch.error?.message??rows.error?.message??"Unable to load evidence");return;}
    setWatching(watch.data?.enabled===true);setEvidence(rows.data??[]);setError("");
  },[selected]);
  useEffect(()=>{void refresh();const t=setInterval(()=>void refresh(),30_000);return()=>clearInterval(t);},[refresh]);
  const toggle=async()=>{if(!selected||busy)return;setBusy(true);const {error}=await supabase.rpc("sus_set_watch",{_user_id:selected.user_id,_enabled:!watching});if(error)toast.error(error.message);else {setWatching(!watching);toast.success(watching?"Monitoring stopped":"Monitoring started");}setBusy(false);};
  return <div className="space-y-4">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldAlert className="h-5 w-5 text-primary"/>Sus</h2>
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();void search();}}><Input aria-label="Find Sus player" placeholder="Player username" value={query} maxLength={50} onChange={e=>setQuery(e.target.value)}/><Button type="submit" size="icon" disabled={busy||query.trim().length<2} aria-label="Search players"><Search className="h-4 w-4"/></Button></form>
    <div className="flex flex-wrap gap-2">{players.map(p=><Button key={p.user_id} variant={selected?.user_id===p.user_id?"default":"outline"} onClick={()=>{setSelected(p);setEvidence([]);setWatching(false);}}>{p.username}</Button>)}</div>
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    {selected&&<><div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"><strong>{selected.username}</strong><div className="flex gap-2"><Button variant={watching?"default":"outline"} disabled={busy} onClick={()=>void toggle()}><Eye className="mr-2 h-4 w-4"/>{watching?"Monitoring ON":"Start monitoring"}</Button><Button variant="ghost" size="icon" aria-label="Refresh Sus evidence" onClick={()=>void refresh()}><RefreshCw className="h-4 w-4"/></Button></div></div>
      {evidence.length===0?<p className="text-sm text-muted-foreground">No gameplay evidence received yet.</p>:evidence.map(e=><article key={e.id} className="space-y-2 border-b border-border py-3"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{e.game_mode} · {e.verdict??e.status}</strong><time className="text-muted-foreground">{new Date(e.created_at).toLocaleString()}</time></div><p className="text-xs text-muted-foreground">{e.source==="server_verified"?"Verified evidence":"Client report · not verified proof"}</p>{Array.isArray(e.flags)&&e.flags.map((flag,i)=><p className="text-sm text-destructive" key={i}>{String(flag)}</p>)}<p className="whitespace-pre-wrap text-sm">{e.reasoning??e.error??"AI review pending"}</p></article>)}
    </>}
  </div>;
}