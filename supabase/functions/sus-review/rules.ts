// This server copy is deliberately deployment-local; the browser cannot authorize bans.
export type InputEvent = {t:number;kind:"click"|"key"|"move";key?:string;x?:number;y?:number};
export function flagsFor(events:InputEvent[]) {
  const flags:string[]=[];
  const clicks=events.filter(e=>e.kind==="click").map(e=>e.t);
  for(let i=24;i<clicks.length;i++) if(clicks[i]-clicks[i-24]<1000){flags.push("autoclicker: 25 clicks within one second");break;}
  for(const key of new Set(events.filter(e=>e.kind==="key").map(e=>e.key))){
    const ts=events.filter(e=>e.kind==="key"&&e.key===key).map(e=>e.t);
    if(ts.length<31)continue;
    const gaps=ts.slice(-30).map((t,i)=>t-ts[ts.length-31+i]);
    const mean=gaps.reduce((a,b)=>a+b,0)/30;
    const variation=Math.sqrt(gaps.reduce((a,b)=>a+(b-mean)**2,0)/30)/mean;
    if(mean>0&&mean<150&&variation<.03)flags.push(`macro: repeated ${key} input with under 3% timing variation`);
  }
  return flags;
}