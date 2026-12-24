import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Moved from the verify-recaptcha backend function: checks a reCAPTCHA v3 token with Google.
// Public by design (it runs before sign-in); it only ever answers pass/fail for the caller's own token.
const inputSchema = z.object({
  token: z.string().catch(""),
  action: z.string().catch(""),
});

export type VerifyRecaptchaResult =
  | { success: boolean; score: number; action: string; errors: string[] }
  | { success: false; error: string };

const SCORE_THRESHOLD = 0.5;

export const verifyRecaptcha = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => inputSchema.parse(input ?? {}))
  .handler(async ({ data }): Promise<VerifyRecaptchaResult> => {
    try {
      if (!data.token) return { success: false, error: "Missing token" };

      const secret = process.env["RECAPTCHA_SECRET_KEY"];
      if (!secret) return { success: false, error: "Server not configured" };

      const params = new URLSearchParams();
      params.set("secret", secret);
      params.set("response", data.token);

      const verifyRes = await fetch("https://www.google.com/recaptcha/api/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });
      const result = (await verifyRes.json()) as Record<string, unknown>;

      // reCAPTCHA v3: validate score and (optionally) action
      const score = typeof result["score"] === "number" ? result["score"] : 0;
      const action = typeof result["action"] === "string" ? result["action"] : "";
      const rawErrors = result["error-codes"];
      const errors = Array.isArray(rawErrors) ? rawErrors.map(String) : [];
      const passed = !!result["success"] && score >= SCORE_THRESHOLD && (!data.action || action === data.action);

      return { success: passed, score, action, errors };
    } catch (err) {
      console.error("verifyRecaptcha failed:", err);
      return { success: false, error: "Verification failed" };
    }
  });
