import { useEffect, useRef, useState } from "react";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePotions } from "@/features/temporary/localAdapters";
import { POTIONS, potionForHotkey, type PotionId } from "@/lib/potions";
import { activateMatchPotion, matchPotionActive, matchPotionPlayer, matchPotionRemaining, resetMatchPotions } from "@/lib/matchPotions";
import { toast } from "sonner";
export function MatchPotionBelt({mode}:{mode:string}){
  const {stock,busy,run}=usePotions();const [remaining,setRemaining]=useState(matchPotionRemaining);
  const [alive,setAlive]=useState(false);const pending=useRef(false);const drinkRef=useRef<(id:PotionId)=>void>(()=>{});
  useEffect(()=>{resetMatchPotions(mode);const t=setInterval(()=>{setRemaining(matchPotionRemaining());setAlive((matchPotionPlayer()?.hp??0)>0);},150);return()=>{clearInterval(t);resetMatchPotions(null);};},[mode]);
  const drink=async(id:PotionId)=>{
    const player=matchPotionPlayer();
    if(pending.current||busy||!player||(player.hp??0)<=0||matchPotionActive(id)||!stock||stock.potions[id]<1)return;
    pending.current=true;
    try{const next=await run("consume",id);if(next&&matchPotionPlayer()===player&&activateMatchPotion(id))toast.success(`${POTIONS.find(p=>p.id===id)?.name} active`);}
    finally{pending.current=false;}
  };
  drinkRef.current=id=>void drink(id);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.repeat||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLElement&&e.target.isContentEditable)return;const id=potionForHotkey(e.key);if(id){e.preventDefault();drinkRef.current(id);}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);},[]);
  return <div aria-label="Potion belt" className="pointer-events-auto fixed bottom-44 left-1/2 z-40 grid w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 grid-cols-3 gap-1 rounded-md border border-border bg-background/95 p-1 shadow-lg">
    {POTIONS.map(p=><Button key={p.id} variant="ghost" size="sm" className={`h-12 min-w-0 gap-1 px-1 ${p.className}`} aria-label={`Drink ${p.name}`} title={`${p.name} · ${p.effect}`} disabled={busy||!alive||!stock||stock.potions[p.id]<1||remaining[p.id]>0} onClick={()=>void drink(p.id)}><FlaskConical className="hidden h-4 w-4 sm:block"/><span className="flex min-w-0 flex-col text-xs"><span>{p.name}</span><span>{remaining[p.id]>0?`${Math.ceil(remaining[p.id])}s`:`${p.hotkey} · ×${stock?.potions[p.id]??0}`}</span></span></Button>)}
  </div>;
}