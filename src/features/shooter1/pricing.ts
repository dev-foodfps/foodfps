// Mirrors public.buy_shooter1_gun on the server. The server is authoritative;
// this copy only drives what the shop shows.
export type ShooterCurrency = "coins" | "gems" | "gold";

export const SHOOTER1_PRICES: Record<string, { currency: ShooterCurrency; price: number }> = {
  common: { currency: "coins", price: 150 },
  uncommon: { currency: "coins", price: 400 },
  rare: { currency: "gems", price: 60 },
  epic: { currency: "gems", price: 150 },
  legendary: { currency: "gold", price: 25 },
  mythic: { currency: "gold", price: 60 },
  exotic: { currency: "gold", price: 120 },
  godly: { currency: "gold", price: 250 },
};

/** Returns null when a gun can never be bought (owner-only / owner rarity). */
export function shooterGunPrice(gun: { rarity: string; ownerOnly?: boolean | undefined }) {
  if (gun.ownerOnly || gun.rarity === "owner") return null;
  return SHOOTER1_PRICES[gun.rarity] ?? null;
}

export function canAfford(wallet: Record<ShooterCurrency, number>, gun: { rarity: string; ownerOnly?: boolean | undefined }) {
  const p = shooterGunPrice(gun);
  return !!p && wallet[p.currency] >= p.price;
}
