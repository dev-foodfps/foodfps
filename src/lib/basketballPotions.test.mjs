import { test } from "node:test";
import assert from "node:assert/strict";
import { basketballThrowSpeed, basketballStamina } from "./basketballPotions.ts";
test("Strength speeds Basketball throws without changing ordinary throws",()=>{assert.equal(basketballThrowSpeed(false),1);assert.equal(basketballThrowSpeed(true),1.5);});
test("Regeneration restores sprint stamina even while sprinting",()=>{assert.equal(basketballStamina(50,.04,true,false),49);assert.equal(basketballStamina(50,.04,true,true),50);assert.equal(basketballStamina(50,.04,false,true),51.4);});
test("sprint stamina cannot overfill or become negative",()=>{assert.equal(basketballStamina(100,.04,false,true),100);assert.equal(basketballStamina(0,.04,true,false),0);});