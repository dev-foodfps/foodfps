import { test } from "node:test";
import assert from "node:assert/strict";
import { evidenceMetrics } from "./susEvidence.ts";
test("16 CPS evidence exposes concrete click rate and zero variation", () => {
  const metrics = evidenceMetrics(Array.from({length:21},(_,i)=>({kind:"click",t:i*62.5})));
  assert.equal(metrics.cps,16); assert.equal(metrics.variation,0); assert.equal(metrics.clicks,21);
});
test("invalid intervals are not presented as verified clicking speed", () => {
  assert.equal(evidenceMetrics([{kind:"click",t:1},{kind:"click",t:1}]).cps,null);
});
test("key and movement totals remain separate from clicks", () => {
  const m=evidenceMetrics([{kind:"key",t:0,key:"r"},{kind:"move",t:1,x:2,y:3}]);
  assert.equal(m.keys,1);assert.equal(m.movement,1);assert.equal(m.clicks,0);
});