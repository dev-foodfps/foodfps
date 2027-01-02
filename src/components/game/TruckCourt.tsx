import {useCallback,useEffect,useState} from "react";
import {supabase} from "@/integrations/supabase/client";
import {Button} from "@/components/ui/button";
import {Card} from "@/components/ui/card";
import {Textarea} from "@/components/ui/textarea";
import {Badge} from "@/components/ui/badge";
import {toast} from "sonner";
import {Gavel,MessageCircle,Radio,CheckCircle2,XCircle,Send} from "lucide-react";

export type TruckFineRecord={amount:number;reason:string;evidence:{speed_kmh:number;speed_limit_kmh:number;weather:string;traffic_signal:string;x:number;z:number;contract:string};videoBlob?:Blob|null;videoUrl?:string|null;videoState?:"ready"|"recording"|"unavailable"};
type CaseRow={id:string;user_id:string;username:string;fine_amount:number;reason:string;evidence:Record<string,unknown>;driver_statement:string;status:"pending"|"in_session"|"approved"|"declined"|"paid";owner_id:string|null;owner_username:string|null;owner_decision_note:string|null;created_at:string};
type MessageRow={id:string;sender_id:string;sender_username:string;sender_role:"driver"|"owner";message:string};
const db=supabase as any;

export function TruckFineCourt({fine,username,onPaid,onApproved,onPayDeclined}:{fine:TruckFineRecord;username:string;onPaid:()=>void;onApproved:()=>void;onPayDeclined:(amount:number)=>void}){
 const [step,setStep]=useState<"fine"|"statement"|"case">("fine");
 const [statement,setStatement]=useState("");
 const [caseRow,setCaseRow]=useState<CaseRow|null>(null);
 const [messages,setMessages]=useState<MessageRow[]>([]);
 const [chat,setChat]=useState("");
 const [busy,setBusy]=useState(false);
 const refresh=useCallback(async(id:string)=>{const {data,error}=await db.from("truck_court_messages").select("*").eq("case_id",id).order("created_at",{ascending:true}).limit(100);if(!error)setMessages(data??[]);},[]);
 useEffect(()=>{if(!caseRow?.id)return;let live=true;void refresh(caseRow.id);const channel=supabase.channel("truck-court-driver-"+caseRow.id).on("postgres_changes",{event:"UPDATE",schema:"public",table:"truck_court_cases",filter:"id=eq."+caseRow.id},p=>{if(live&&p.new)setCaseRow(p.new as CaseRow)}).on("postgres_changes",{event:"INSERT",schema:"public",table:"truck_court_messages",filter:"case_id=eq."+caseRow.id},()=>{if(live)void refresh(caseRow.id)}).subscribe();return()=>{live=false;void supabase.removeChannel(channel)};},[caseRow?.id,refresh]);
 const submit=async()=>{
  if(statement.trim().length<8){toast.error("Write a clear statement first.");return;}
  setBusy(true);
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){setBusy(false);toast.error("Sign in again before challenging.");return;}
  let videoPath:string|null=null;
  const caseEvidence:Record<string,unknown>={...fine.evidence};
  if(fine.videoBlob) {
    const extension=fine.videoBlob.type.includes("mp4")?"mp4":"webm";
    videoPath=user.id+"/"+crypto.randomUUID()+"."+extension;
    const contentType=extension==="mp4"?"video/mp4":"video/webm";
    const {error:uploadError}=await supabase.storage.from("truck-court-evidence").upload(videoPath,fine.videoBlob,{
      contentType,cacheControl:"3600",upsert:false,
    });
    if(uploadError) {
      setBusy(false);
      console.error("Court video upload failed:",uploadError);
      toast.error("Video evidence upload failed. Retry the challenge before submitting.");
      return;
    }
    caseEvidence["video_path"]=videoPath;
    caseEvidence["video_bucket"]="truck-court-evidence";
    caseEvidence["video_content_type"]=contentType;
    caseEvidence["video_size_bytes"]=fine.videoBlob.size;
    caseEvidence["video_duration_seconds"]=8.5;
  } else {
    toast.warning("No gameplay video was available for this fine. Written evidence will still be submitted.");
  }
  const {data,error}=await db.from("truck_court_cases").insert({
    user_id:user.id,username,fine_amount:fine.amount,reason:fine.reason,
    evidence:caseEvidence,driver_statement:statement.trim(),status:"pending",
  }).select("*").single();
  setBusy(false);
  if(error||!data) {
    if(videoPath) await supabase.storage.from("truck-court-evidence").remove([videoPath]);
    console.error(error);
    toast.error("Court submission failed. Check the court and video-storage migrations.");
    return;
  }
  setCaseRow(data as CaseRow);
  setStep("case");
  toast.success("Case submitted with its evidence video. The truck stays paused for owner review.");
};
 const send=async()=>{if(!caseRow||!chat.trim())return;const {data:{user}}=await supabase.auth.getUser();if(!user)return;const {error}=await db.from("truck_court_messages").insert({case_id:caseRow.id,sender_id:user.id,sender_username:username,sender_role:"driver",message:chat.trim().slice(0,1000)});if(error){toast.error("Message could not be sent.");return;}setChat("");};
 const payDeclined=async()=>{if(!caseRow)return;const {error}=await db.rpc("mark_truck_court_case_paid",{p_case_id:caseRow.id});if(error){toast.error("Could not close the paid case.");return;}onPayDeclined(caseRow.fine_amount);};
 return <div className="absolute inset-0 z-[190] flex items-center justify-center overflow-y-auto bg-black/90 p-3 backdrop-blur-md"><section role="dialog" aria-modal="true" className="my-auto flex max-h-[96%] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-amber-300/40 bg-slate-950 text-white shadow-2xl">
 <header className="flex items-center justify-between border-b border-white/10 bg-slate-900 px-4 py-3"><div><p className="text-[10px] font-black uppercase tracking-widest text-amber-300">Port Meridian Municipal Court</p><h2 className="text-2xl font-black">Traffic Court</h2></div><Gavel className="h-8 w-8 text-amber-300"/></header>
 <div className="min-h-0 space-y-4 overflow-y-auto p-4 sm:p-5">
 {step!=="case"?<>
 <div className="rounded-xl border border-rose-400/30 bg-rose-950/30 p-4 text-center"><p className="text-xs font-black uppercase tracking-widest text-rose-200">Traffic citation · {username}</p><h3 className="mt-1 text-5xl font-black text-rose-500 sm:text-6xl">FINE ${fine.amount.toLocaleString()}</h3><p className="mt-2 font-black uppercase">REASON: {fine.reason}</p></div>
 <Card className="border-white/10 bg-slate-900 p-3 text-white"><p className="mb-2 text-xs font-black uppercase text-slate-400">Recorded evidence</p><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{Object.entries(fine.evidence).map(([k,v])=><div key={k} className="rounded-lg bg-slate-950 p-2"><p className="text-[9px] font-bold uppercase text-slate-500">{k.replace(/_/g," ")}</p><p className="text-sm font-bold">{String(v)}</p></div>)}</div></Card>
 {fine.videoUrl?<div className="rounded-xl border border-emerald-400/30 bg-slate-900 p-3"><p className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300"><Radio className="h-4 w-4"/> Gameplay video · about 8–9 seconds</p><video src={fine.videoUrl} controls playsInline preload="metadata" className="max-h-64 w-full rounded-lg bg-black"/><p className="mt-2 text-[11px] text-slate-400">Recorded from the driving view immediately before and after the violation.</p></div>:<div className="rounded-xl border border-white/10 bg-slate-900 p-3 text-xs text-slate-300">{fine.videoState==="recording"?"Saving the gameplay clip...":"Video recording was unavailable in this browser. Written evidence is still available."}</div>}
 {step==="fine"?<><div className="grid gap-2 sm:grid-cols-2"><Button onClick={onPaid} className="h-12 bg-emerald-600 text-base font-black hover:bg-emerald-500">PAY FINE · ${fine.amount.toLocaleString()}</Button><Button variant="outline" onClick={()=>setStep("statement")} className="h-12 border-rose-400 text-base font-black text-rose-200 hover:bg-rose-950">CHALLENGE IN COURT</Button></div><p className="text-center text-xs text-slate-400">Pay now, or challenge the fine for manual owner review.</p></>:<><label className="block text-sm font-bold text-amber-200">Your statement to the court</label><Textarea value={statement} onChange={e=>setStatement(e.target.value)} rows={4} maxLength={1200} placeholder="Explain why you believe the fine should be dismissed. An owner reviews this alongside the evidence." className="border-slate-700 bg-slate-900 text-white"/><div className="grid gap-2 sm:grid-cols-2"><Button variant="outline" onClick={()=>setStep("fine")} className="border-slate-600">Back</Button><Button disabled={busy||statement.trim().length<8} onClick={()=>void submit()} className="bg-amber-500 font-black text-slate-950">{busy?"SUBMITTING...":"SUBMIT TO OWNER"}</Button></div></>}
 </>:<>
 <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900 p-3"><div><p className="text-xs font-black uppercase text-slate-400">Case #{caseRow!.id.slice(0,8)}</p><p className="text-xl font-black text-rose-400">Fine ${caseRow!.fine_amount.toLocaleString()}</p><p className="text-xs text-slate-300">{caseRow!.reason}</p></div><Badge>{caseRow!.status.toUpperCase()}</Badge></div>
 {caseRow!.status==="approved"?<div className="rounded-xl border border-emerald-400/30 bg-emerald-950/30 p-4 text-center"><CheckCircle2 className="mx-auto h-9 w-9 text-emerald-300"/><p className="mt-2 text-xl font-black text-emerald-300">CHALLENGE APPROVED</p><p className="text-sm">The owner dismissed the fine. No payment is due.</p>{caseRow!.owner_decision_note&&<p className="mt-2 text-sm">{caseRow!.owner_decision_note}</p>}<Button className="mt-4 w-full" onClick={onApproved}>RETURN TO ROUTE</Button></div>:caseRow!.status==="declined"?<div className="rounded-xl border border-rose-400/30 bg-rose-950/30 p-4 text-center"><XCircle className="mx-auto h-9 w-9 text-rose-300"/><p className="mt-2 text-xl font-black text-rose-300">CHALLENGE DECLINED</p><p className="text-sm">The owner upheld the fine.</p>{caseRow!.owner_decision_note&&<p className="mt-2 text-sm">{caseRow!.owner_decision_note}</p>}<Button className="mt-4 w-full bg-rose-600 font-black" onClick={()=>void payDeclined()}>PAY FINE · ${caseRow!.fine_amount.toLocaleString()}</Button></div>:<>
 <div className="rounded-xl border border-amber-400/30 bg-amber-950/20 p-3"><p className="font-black text-amber-200">{caseRow!.status==="in_session"?"OWNER JOINED · LIVE SESSION":"WAITING FOR OWNER REVIEW"}</p><p className="mt-1 text-xs text-slate-300">Your truck is paused. Use the courtroom chat to discuss the evidence.</p></div>
 <div className="rounded-xl border border-white/10 bg-slate-900 p-3"><p className="mb-2 flex items-center gap-2 text-xs font-black uppercase"><Radio className="h-4 w-4 text-emerald-300"/> Live courtroom discussion</p><div className="max-h-48 space-y-2 overflow-y-auto rounded-lg bg-slate-950 p-2">{messages.map(m=><div key={m.id} className={"rounded-lg p-2 text-sm "+(m.sender_role==="owner"?"ml-5 bg-amber-500/10":"mr-5 bg-slate-800")}><p className="mb-1 text-[10px] font-black text-slate-400">{m.sender_username} · {m.sender_role}</p><p className="whitespace-pre-wrap">{m.message}</p></div>)}</div><div className="mt-2 flex gap-2"><Textarea rows={2} value={chat} onChange={e=>setChat(e.target.value)} placeholder="Your message to the owner..." className="border-slate-700 bg-slate-950 text-white"/><Button size="icon" onClick={()=>void send()} disabled={!chat.trim()}><Send className="h-4 w-4"/></Button></div></div>
 </>}
 </>}
 </div></section></div>;
}

export function TruckCourtPanel({userId,ownerUsername,open}:{userId:string;ownerUsername:string;open:boolean}){
 const [cases,setCases]=useState<CaseRow[]>([]);const [selectedId,setSelectedId]=useState<string|null>(null);const [messages,setMessages]=useState<MessageRow[]>([]);const [draft,setDraft]=useState("");const [note,setNote]=useState("");const [busy,setBusy]=useState(false);
 const [evidenceVideoUrl,setEvidenceVideoUrl]=useState<string|null>(null);
 const selected=cases.find(c=>c.id===selectedId)??null;
 useEffect(()=>{
  const path=selected?.evidence?.["video_path"];
  if(!open||typeof path!=="string"){setEvidenceVideoUrl(null);return;}
  let current=true;
  setEvidenceVideoUrl(null);
  void supabase.storage.from("truck-court-evidence").createSignedUrl(path,1800).then(({data,error})=>{
   if(!current)return;
   if(error){console.error("Could not create private court video URL:",error);setEvidenceVideoUrl(null);return;}
   setEvidenceVideoUrl(data?.signedUrl??null);
  });
  return()=>{current=false;};
 },[open,selected?.id]);
 const loadCases=useCallback(async()=>{const {data,error}=await db.from("truck_court_cases").select("*").order("created_at",{ascending:false}).limit(100);if(error){console.error(error);return;}setCases(data??[]);setSelectedId(old=>old&&(data??[]).some((c:CaseRow)=>c.id===old)?old:((data??[])[0]?.id??null));},[]);
 const loadMessages=useCallback(async(id:string)=>{const {data,error}=await db.from("truck_court_messages").select("*").eq("case_id",id).order("created_at",{ascending:true}).limit(100);if(!error)setMessages(data??[]);},[]);
 useEffect(()=>{if(!open)return;void loadCases();const ch=supabase.channel("truck-court-owner-cases").on("postgres_changes",{event:"*",schema:"public",table:"truck_court_cases"},()=>void loadCases()).subscribe();return()=>{void supabase.removeChannel(ch);};},[open,loadCases]);
 useEffect(()=>{if(!open||!selectedId){setMessages([]);return;}void loadMessages(selectedId);const ch=supabase.channel("truck-court-owner-msg-"+selectedId).on("postgres_changes",{event:"INSERT",schema:"public",table:"truck_court_messages",filter:"case_id=eq."+selectedId},()=>void loadMessages(selectedId)).subscribe();return()=>{void supabase.removeChannel(ch);};},[open,selectedId,loadMessages]);
 const join=async()=>{if(!selected)return;setBusy(true);const {error}=await db.from("truck_court_cases").update({status:"in_session",owner_id:userId,owner_username:ownerUsername||"Owner",session_started_at:new Date().toISOString()}).eq("id",selected.id);setBusy(false);if(error){toast.error("Could not join. Check court migration.");return;}await loadCases();toast.success("Joined live court session.");};
 const send=async()=>{if(!selected||!draft.trim())return;const {error}=await db.from("truck_court_messages").insert({case_id:selected.id,sender_id:userId,sender_username:ownerUsername||"Owner",sender_role:"owner",message:draft.trim().slice(0,1000)});if(error){toast.error("Message could not be sent.");return;}setDraft("");await loadMessages(selected.id);};
 const decide=async(status:"approved"|"declined")=>{if(!selected)return;setBusy(true);const {error}=await db.from("truck_court_cases").update({status,owner_id:userId,owner_username:ownerUsername||"Owner",owner_decision_note:note.trim()||null,reviewed_at:new Date().toISOString()}).eq("id",selected.id);setBusy(false);if(error){toast.error("Could not save ruling.");return;}setNote("");await loadCases();toast.success(status==="approved"?"Challenge approved; fine dismissed.":"Challenge declined; driver must pay.");};
 const pending=cases.filter(c=>["pending","in_session"].includes(c.status));const closed=cases.filter(c=>["approved","declined","paid"].includes(c.status));
 return <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="flex items-center gap-2 text-lg font-black"><Gavel className="h-5 w-5 text-amber-400"/> Truck Driver Court</h3><p className="text-sm text-muted-foreground">Review proof, join live hearings, and issue rulings.</p></div><Button variant="outline" size="sm" onClick={()=>void loadCases()}>Refresh</Button></div>
 <div className="grid gap-3 lg:grid-cols-[280px_1fr]"><Card className="max-h-[640px] space-y-2 overflow-y-auto p-3"><p className="text-xs font-black uppercase text-muted-foreground">Awaiting review · {pending.length}</p>{pending.map(c=><button key={c.id} onClick={()=>setSelectedId(c.id)} className={"w-full rounded-lg border p-3 text-left "+(selectedId===c.id?"border-amber-400 bg-amber-400/10":"border-border hover:bg-muted/60")}><div className="flex justify-between gap-2"><b>{c.username}</b><Badge>{c.status==="in_session"?"LIVE":"PENDING"}</Badge></div><p className="mt-1 text-sm text-rose-500">Fine: ${c.fine_amount.toLocaleString()}</p><p className="text-xs text-muted-foreground">{c.reason}</p></button>)}<p className="pt-3 text-xs font-black uppercase text-muted-foreground">Past rulings · {closed.length}</p>{closed.slice(0,20).map(c=><button key={c.id} onClick={()=>setSelectedId(c.id)} className="w-full rounded-lg border border-border p-2 text-left text-xs"><div className="flex justify-between"><b>{c.username}</b><span>{c.status.toUpperCase()}</span></div><span className="text-muted-foreground">${c.fine_amount.toLocaleString()} · {c.reason}</span></button>)}{!cases.length&&<p className="py-8 text-center text-sm text-muted-foreground">No court cases yet.</p>}</Card>
 <Card className="min-w-0 space-y-4 p-4">{!selected?<p className="py-12 text-center text-sm text-muted-foreground">Select a case.</p>:<>
 <div className="flex items-start justify-between"><div><p className="text-xs font-black uppercase text-amber-500">Case evidence</p><h4 className="text-xl font-black">{selected.username} · ${selected.fine_amount.toLocaleString()}</h4><p className="text-sm text-muted-foreground">{selected.reason}</p></div><Badge>{selected.status.toUpperCase()}</Badge></div>
 <div className="rounded-xl border border-border bg-muted/40 p-3"><p className="mb-2 text-xs font-black uppercase">Evidence</p><div className="grid gap-2 sm:grid-cols-2">{Object.entries(selected.evidence??{}).map(([k,v])=><div key={k} className="rounded-md bg-background/70 p-2"><p className="text-[10px] font-bold uppercase text-muted-foreground">{k.replace(/_/g," ")}</p><p className="break-words text-sm font-semibold">{String(v)}</p></div>)}</div></div>
  {typeof selected.evidence?.["video_path"]==="string"?<div className="rounded-xl border border-emerald-400/30 bg-emerald-500/5 p-3"><p className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-600"><Radio className="h-4 w-4"/> Fine video evidence</p>{evidenceVideoUrl?<video src={evidenceVideoUrl} controls playsInline preload="auto" className="max-h-80 w-full rounded-lg bg-black"/>:<p className="text-xs text-muted-foreground">Loading secure video evidence...</p>}</div>:<div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">No video clip was attached to this case.</div>}
 <div className="rounded-xl bg-muted/40 p-3"><p className="mb-1 text-xs font-black uppercase">Driver's statement</p><p className="whitespace-pre-wrap text-sm">{selected.driver_statement}</p></div>
 <div className="space-y-2 rounded-xl border border-border p-3"><p className="flex items-center gap-2 text-sm font-black"><Radio className="h-4 w-4 text-emerald-500"/> Live hearing {selected.owner_id?"· owner joined":""}</p><div className="max-h-48 space-y-2 overflow-y-auto rounded-lg bg-muted/40 p-2">{messages.map(m=><div key={m.id} className={"rounded-lg p-2 text-sm "+(m.sender_role==="owner"?"ml-6 bg-primary/10":"mr-6 bg-background")}><p className="text-[10px] font-black text-muted-foreground">{m.sender_username} · {m.sender_role}</p><p className="whitespace-pre-wrap">{m.message}</p></div>)}</div><div className="flex gap-2"><Textarea rows={2} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Talk with the driver..."/><Button size="icon" onClick={()=>void send()} disabled={!draft.trim()}><Send className="h-4 w-4"/></Button></div><Button variant="secondary" className="w-full" disabled={busy||["approved","declined","paid"].includes(selected.status)} onClick={()=>void join()}><MessageCircle className="mr-2 h-4 w-4"/>Join live session</Button></div>
 {["pending","in_session"].includes(selected.status)&&<div className="space-y-2 border-t border-border pt-3"><p className="text-sm font-bold">Final owner ruling</p><Textarea value={note} onChange={e=>setNote(e.target.value)} maxLength={500} rows={2} placeholder="Optional explanation..."/><div className="grid grid-cols-2 gap-2"><Button disabled={busy} onClick={()=>void decide("approved")} className="bg-emerald-600 text-white hover:bg-emerald-700"><CheckCircle2 className="mr-2 h-4 w-4"/>Approve</Button><Button disabled={busy} variant="destructive" onClick={()=>void decide("declined")}><XCircle className="mr-2 h-4 w-4"/>Decline</Button></div></div>}
 </>}</Card></div></div>;
}
