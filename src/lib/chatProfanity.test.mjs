import { test } from "node:test";
import assert from "node:assert/strict";
import { containsProfanity } from "./chatProfanity.ts";
for (const message of ["hello", "Hello!", "hello everyone", "shell", "class", "pass", "assessment", "grass", "hello, welcome to class!"]) {
  test(`ordinary message is not an offense: ${message}`, () => assert.equal(containsProfanity(message), false));
}
for (const message of ["shit", "you asshole", "sh1t", "f.u.c.k", "fuuuuck", "hello, shit!"]) {
  test(`whole-word profanity remains detected: ${message}`, () => assert.equal(containsProfanity(message), true));
}