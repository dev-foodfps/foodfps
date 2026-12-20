import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { inputFlags, type SusEvent } from "@/lib/susRules";
import { currentMaterialTracker } from "@/lib/materialSpot";
import { matchPotionPlayer } from "@/lib/matchPotions";
import { AutoClickerDetector } from "@/lib/autoClicker";

export function useSusTelemetry(mode: string | null, userId: string | undefined) {
  useEffect(() => {
    if (!mode || !userId) return;
    let watched = false, stopped = false, busy = false;
    let events: SusEvent[] = [];
    const start = performance.now();
    const detector = new AutoClickerDetector();
    let lastAttempt = -Infinity;
    const check = async () => {
      const {data} = await supabase.rpc("sus_status");
      if (!stopped) watched = data === true;
    };
    void check();
    const add = (event: SusEvent) => { events.push(event); if (events.length > 600) events.shift(); };
    const isGameTarget = (target: EventTarget | null) => target instanceof HTMLCanvasElement || target === document.body;
    const click = (e: PointerEvent) => {
      if (!e.isTrusted || e.button !== 0 || !isGameTarget(e.target)) return;
      add({t:performance.now()-start,kind:"click"});
      if (detector.click(e.timeStamp)) void flush();
    };
    const key = (e: KeyboardEvent) => {
      if (!e.isTrusted || e.repeat || !isGameTarget(e.target) || !["w","a","s","d","r","q"," ","1","2","3","4","5","6","7","8"].includes(e.key.toLowerCase())) return;
      add({t:performance.now()-start,kind:"key",key:e.key.toLowerCase()});
    };
    const move = window.setInterval(() => {
      if (!watched) return;
      const p = currentMaterialTracker()?.playerRef.current ?? matchPotionPlayer();
      if (p && typeof p.x === "number") { const y = p.y ?? ("z" in p ? p.z : undefined); add({t:performance.now()-start,kind:"move",x:p.x,...(y !== undefined ? {y} : {})}); };
    },100);
    const flush = async () => {
      if (busy || stopped) return;
      if (performance.now() - lastAttempt < 60_000) return;
      const flags=inputFlags(events);
      if (!watched && flags.length === 0) { events=events.filter(e=>e.kind!=="move").slice(-60); return; }
      if (events.length === 0) return;
      const batch=events; events=[]; busy=true;
      lastAttempt=performance.now();
      try {
        const {error}=await supabase.functions.invoke("sus-review",{body:{batch_id:crypto.randomUUID(),mode,events:batch}});
        if (error && !stopped) events=[...batch,...events].slice(-600);
      } finally {busy=false;}
    };
    const timer=window.setInterval(()=>{void check(); void flush();},30_000);
    window.addEventListener("pointerdown",click,true);
    window.addEventListener("keydown",key,true);
    return()=>{stopped=true; clearInterval(timer);clearInterval(move);window.removeEventListener("pointerdown",click,true);window.removeEventListener("keydown",key,true);};
  },[mode,userId]);
}