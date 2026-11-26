import { expect, test } from "bun:test";
import { moderationDecision } from "./postModeration";

test("only an explicit approval publishes a post", () => {
  expect(moderationDecision("Approve").decision).toBe("approve");
  expect(moderationDecision("Do not approve this post").decision).toBe("pending");
  expect(moderationDecision("Decline: inappropriate image")).toEqual({ decision: "decline", reason: "inappropriate image" });
});
test("missing or ambiguous moderation preserves the pending state", () => {
  for (const response of ["", "Approve or Decline", "not approved", "Unavailable"]) {
    expect(moderationDecision(response).decision).toBe("pending");
  }
});