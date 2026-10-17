import { describe, expect, test } from "bun:test";
import { hasAcceptedCurrentTerms, TERMS_EFFECTIVE_AT } from "./termsPolicy.ts";

describe("renewed terms acceptance", () => {
  test("previous acceptance requires acceptance again", () => {
    expect(hasAcceptedCurrentTerms(true, "2026-10-16T23:59:59Z")).toBe(false);
  });
  test("current acceptance permits play", () => {
    expect(hasAcceptedCurrentTerms(true, TERMS_EFFECTIVE_AT)).toBe(true);
  });
  test("missing or invalid acceptance cannot permit play", () => {
    expect(hasAcceptedCurrentTerms(false, TERMS_EFFECTIVE_AT)).toBe(false);
    expect(hasAcceptedCurrentTerms(true, null)).toBe(false);
    expect(hasAcceptedCurrentTerms(true, "invalid")).toBe(false);
  });
});