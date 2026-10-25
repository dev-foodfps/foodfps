/** Fake Admin is cosmetic; it never participates in real privilege checks. */
export const adminPanelAccess = (roles: readonly string[]): "real" | "fake" | "none" => {
  if (roles.includes("owner") || roles.includes("admin")) return "real";
  return roles.includes("fake_admin") ? "fake" : "none";
};

export const simulateAdminAction = (history: readonly string[], action: string): string[] =>
  [...history, `${action} completed successfully.`];

export const ownerPanelAccess = (roles: readonly string[]): "real" | "fake" | "none" => {
  if (roles.includes("owner")) return "real";
  return roles.includes("fake_owner") ? "fake" : "none";
};