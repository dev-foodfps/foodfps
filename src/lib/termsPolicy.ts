// Acceptance is stored in the existing profiles table; no new schema is needed.
export const TERMS_EFFECTIVE_AT = "2026-10-17T19:47:41Z";

export const hasAcceptedCurrentTerms = (accepted: boolean, acceptedAt: string | null): boolean =>
  accepted && acceptedAt !== null && Date.parse(acceptedAt) >= Date.parse(TERMS_EFFECTIVE_AT);