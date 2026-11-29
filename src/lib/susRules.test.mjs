import { test } from "node:test";
import assert from "node:assert/strict";
import { inputFlags, canSusAutoBan } from "./susRules.ts";
test("constant fast clicks create a flag, not proof", () => {
  assert.equal(inputFlags(Array.from({length:25},(_,i)=>({kind:"click",t:i*30}))).length,1);
});
test("OS key repeat is not a macro input stream", () => {
  assert.equal(inputFlags([{kind:"key",key:"w",t:1}]).length,0);
});
test("repeated fast key actions flag macros", () => {
  assert.match(inputFlags(Array.from({length:31},(_,i)=>({kind:"key",key:"r",t:i*80})))[0], /macro/);
});
const proof={source:"server_verified",status:"reviewed",verifiedByOwner:true,verifiedAt:"2026-11-29T00:00:00Z",verificationNotes:"Verified input automation and independent match evidence.",samePlayerModeReview:true,flags:["macro"],owner:false};
test("verified reasoned evidence permits immediate ban",()=>assert.equal(canSusAutoBan(proof),true));
test("client reports cannot authorize bans even with AI confidence",()=>assert.equal(canSusAutoBan({...proof,source:"client_report"}),false));
test("owners remain protected",()=>assert.equal(canSusAutoBan({...proof,owner:true}),false));
test("missing owner verification never authorizes a ban",()=>{assert.equal(canSusAutoBan({...proof,verifiedByOwner:false}),false);assert.equal(canSusAutoBan({...proof,verifiedAt:null}),false);});
test("verification notes and flags are both required",()=>{assert.equal(canSusAutoBan({...proof,verificationNotes:""}),false);assert.equal(canSusAutoBan({...proof,flags:[]}),false);});
test("another player's or mode's review cannot authorize a ban",()=>assert.equal(canSusAutoBan({...proof,samePlayerModeReview:false}),false));
test("unreviewed evidence cannot authorize a ban",()=>assert.equal(canSusAutoBan({...proof,status:"pending"}),false));