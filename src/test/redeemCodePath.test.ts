import { describe, expect, it } from "vitest";
import { getRedeemCodeFromPath } from "@/lib/redeemCodePath";

describe("getRedeemCodeFromPath", () => {
  it("extracts a single-segment code and normalizes its case", () => {
    expect(getRedeemCodeFromPath("/xYtMc")).toBe("XYTMC");
  });

  it("does not interpret other paths as redeem codes", () => {
    expect(getRedeemCodeFromPath("/")).toBeNull();
    expect(getRedeemCodeFromPath("/nested/xytmc")).toBeNull();
    expect(getRedeemCodeFromPath("/bad-code")).toBeNull();
    expect(getRedeemCodeFromPath(`/${"a".repeat(17)}`)).toBeNull();
  });
});
