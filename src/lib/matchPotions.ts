import { emptyPotionTimers, potionActive, potionDamage, potionHeal, POTIONS, type PotionId } from "./potions";
type Player = {hp?:number;maxHp?:number;x?:number;y?:number;z?:number};
let mode:string|null=null;
let player:Player|null=null;
let seen=0;
let timers=emptyPotionTimers();
let lastTick=0;
const wanderDirections=new WeakMap<object,{angle:number;until:number}>();
export const resetMatchPotions=(next:string|null)=>{mode=next;player=null;seen=0;lastTick=0;timers=emptyPotionTimers();};
export const matchPotionActive=(id:PotionId,now=performance.now()/1000)=>!!mode&&potionActive(timers,id,now);
export const matchPotionDamage=(damage:number)=>mode?potionDamage(damage,timers,performance.now()/1000):damage;
export const matchPotionPlayer=()=>seen>performance.now()-500?player:null;
export const matchPotionRemaining=()=>Object.fromEntries(POTIONS.map(p=>[p.id,Math.max(0,timers[p.id]-performance.now()/1000)])) as Record<PotionId,number>;
export function activateMatchPotion(id:PotionId){
  if(!player||typeof player.hp!=="number"||player.hp<=0||!mode)return false;
  const potion=POTIONS.find(p=>p.id===id);if(!potion)return false;
  if (matchPotionActive(id)) return false;
  timers[id]=performance.now()/1000+potion.duration;return true;
}
export function tickMatchPotions(p:Player,onHealth?:(hp:number)=>void){
  if(!mode||mode==="potions"||typeof p.hp!=="number")return;
  const now=performance.now();
  if(player!==p){lastTick=now;if(player)timers=emptyPotionTimers();}
  player=p;seen=now;
  const dt=Math.max(0,Math.min(.033,(now-lastTick)/1000));lastTick=now;
  if(p.hp<=0){timers=emptyPotionTimers();return;}
  const old=p.hp;p.hp=potionHeal(p.hp,p.maxHp??100,dt,timers,now/1000);
  if(p.hp!==old&&Math.ceil(p.hp)!==Math.ceil(old))onHealth?.(Math.ceil(p.hp));
}
/** Smooth random wandering; headings last 1–3 seconds, rather than flickering each frame. */
export function wanderEnemy(e:{x:number;y?:number;z?:number;speed?:number},dt:number,now=performance.now()/1000,rnd=Math.random){
  let direction=wanderDirections.get(e);
  if(!direction||now>=direction.until){direction={angle:rnd()*Math.PI*2,until:now+1+rnd()*2};wanderDirections.set(e,direction);}
  const distance=(e.speed??40)*Math.max(0,Math.min(dt,.05));
  e.x+=Math.cos(direction.angle)*distance;
  if(typeof e.z==="number")e.z+=Math.sin(direction.angle)*distance;
  else if(typeof e.y==="number")e.y+=Math.sin(direction.angle)*distance;
}
export function wanderEnemyInBounds(e:{x:number;y:number;speed?:number;r?:number},dt:number,width:number,height:number){
  wanderEnemy(e,dt);
  const radius=e.r??14;
  e.x=Math.max(radius,Math.min(width-radius,e.x));
  e.y=Math.max(radius,Math.min(height-radius,e.y));
}