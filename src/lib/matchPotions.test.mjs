import { test } from "node:test";
import assert from "node:assert/strict";
import { resetMatchPotions,tickMatchPotions,activateMatchPotion,matchPotionDamage,matchPotionActive,wanderEnemy } from "./matchPotions.ts";
test("strength triples newly emitted damage in other modes",()=>{
  resetMatchPotions("zombie");tickMatchPotions({hp:100});assert.equal(activateMatchPotion("strength"),true);assert.equal(matchPotionDamage(40),120);
});
test("match exit clears all potion effects",()=>{resetMatchPotions(null);assert.equal(matchPotionDamage(40),40);assert.equal(matchPotionActive("strength"),false);});
test("dead players cannot activate potions",()=>{resetMatchPotions("solo");tickMatchPotions({hp:0});assert.equal(activateMatchPotion("invisibility"),false);});
test("invisible enemies wander away from a fixed pursuit path without frame jitter",()=>{
  const enemy={x:0,y:0,speed:40};wanderEnemy(enemy,.025,0,()=>.25);assert.ok(Math.abs(enemy.x)<.001);assert.equal(enemy.y,1);
  wanderEnemy(enemy,.025,.1,()=>.75);assert.equal(enemy.y,2);
});
test("invisibility expires after exactly 12 seconds",()=>{
  const original=globalThis.performance;let now=1000;
  Object.defineProperty(globalThis,"performance",{configurable:true,value:{now:()=>now}});
  try { resetMatchPotions("solo");tickMatchPotions({hp:100});assert.equal(activateMatchPotion("invisibility"),true);now=12999;assert.equal(matchPotionActive("invisibility"),true);now=13000;assert.equal(matchPotionActive("invisibility"),false); }
  finally {Object.defineProperty(globalThis,"performance",{configurable:true,value:original});resetMatchPotions(null);}
});
test("regeneration heals 5 HP per second and never exceeds full health",()=>{
  const original=globalThis.performance;let now=1000;
  Object.defineProperty(globalThis,"performance",{configurable:true,value:{now:()=>now}});
  try {const p={hp:95,maxHp:100};resetMatchPotions("solo");tickMatchPotions(p);activateMatchPotion("regeneration");for(let i=0;i<50;i++){now+=20;tickMatchPotions(p);}assert.ok(Math.abs(p.hp-100)<1e-6);now+=20;tickMatchPotions(p);assert.equal(p.hp,100);}
  finally {Object.defineProperty(globalThis,"performance",{configurable:true,value:original});resetMatchPotions(null);}
});
test("an active potion cannot be reapplied",()=>{resetMatchPotions("solo");tickMatchPotions({hp:100});assert.equal(activateMatchPotion("strength"),true);assert.equal(activateMatchPotion("strength"),false);resetMatchPotions(null);});