/** Protect the account itself, even if its display name is later changed. */
const PROTECTED_ACCOUNT_ID = "346251a6-f2b0-4f1d-b239-b5af383a0af9";
export function isProtectedImpersonationTarget(username: string, userId?: string): boolean {
  return userId === PROTECTED_ACCOUNT_ID || username.trim().toLowerCase() === "admin";
}