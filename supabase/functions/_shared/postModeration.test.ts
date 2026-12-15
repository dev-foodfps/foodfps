import { expect, test } from "bun:test";
import { moderationDecision, moderationImageUrl } from "./postModeration";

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
test("only embedded pictures and public https links reach the moderation model", () => {
  expect(moderationImageUrl("data:image/png;base64,iVBORw0KGgo=")).toBe("data:image/png;base64,iVBORw0KGgo=");
  expect(moderationImageUrl("https://example.com/a.png")).toBe("https://example.com/a.png");
  for (const blocked of [
    "http://example.com/a.png", "https://127.0.0.1/a.png", "https://169.254.169.254/latest/meta-data", "https://[::1]/a.png",
    "https://localhost/a.png", "https://intranet/a.png", "https://db.internal/a.png", "https://2130706433/a.png", "https://0x7f.1/a.png",
    "https://user:pass@example.com/a.png", "https://example.com:8443/a.png", "file:///etc/passwd", "data:text/html;base64,PGI+", "javascript:alert(1)", "", null, 5,
  ]) expect(moderationImageUrl(blocked)).toBe(null);
});
