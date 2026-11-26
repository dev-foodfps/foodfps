export function moderationDecision(response: string): { decision: "approve" | "decline" | "pending"; reason: string | null } {
  const text = response.trim();
  if (/^approve$/i.test(text)) return { decision: "approve", reason: null };
  const match = /^decline\s*:\s*(.{1,200})$/i.exec(text);
  if (match) return { decision: "decline", reason: match[1] };
  return { decision: "pending", reason: null };
}