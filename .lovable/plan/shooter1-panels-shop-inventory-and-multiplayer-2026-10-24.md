# Shooter1 panels, shop, inventory and multiplayer

## What you'll get
1. **Shooter1 Admin panel and Owner panel**: the same controls as the original Shooter1 panels, opened from the Shooter1 button under Party. Only FoodFPS admins and owners can see them.
2. **Separate Shooter1 ban list**: Shooter1 bans block a player from Shooter1 modes only. Admins can add, view and lift bans, with a reason and duration.
3. **Separate Shooter1 admin-abuse panel**: owner-triggered events (like the original Shooter1 admin abuse), plus a log of what was triggered and by whom.
4. **Shooter1 Shop**: all 40 Shooter1 guns, bought with FoodFPS currency based on rarity:
   - Common and uncommon guns cost Coins
   - Rare and epic guns cost Gems
   - Legendary guns cost Gold
   - Owner-only guns are never for sale
5. **Shooter1 Inventory**: shows the Shooter1 guns you own. Only guns you own can go into your loadout. Your purchases are saved to your FoodFPS account, so they carry across devices.
6. **Shooter1 Multiplayer**: the same rooms, join codes and gameplay as the original Shooter1, made cheat-safe:
   - The host checks every hit and is the only one who changes health, kills and enemies
   - Players can't set their own health or damage
   - Shooter1's own database is used only for live movement and shots. Accounts, ranks, bans, purchases and scores all stay in FoodFPS.

## What I need from you
- The Shooter1 project's web address and its **public** (publishable) key. That key is safe to share. Don't send any private or secret key.

## Technical details
- New FoodFPS tables (no new database): `shooter1_owned_guns`, `shooter1_bans`, `shooter1_abuse_events`. Each has row-level security and access grants, with role checks done on the server through `has_role` / `is_owner`.
- Purchases go through a server function that checks the price for the gun's rarity, takes the currency and records ownership in one step.
- A second client for Shooter1 Realtime, used for broadcast and presence only. It has no auth and makes no table reads or writes. Room codes are random; the host's join is checked against FoodFPS rooms.
- Host-authority protocol: clients send their inputs and shot intents; the host simulates, checks range and fire-rate, and sends back the authoritative state. Tests cover price per rarity, ban scope, owner-only guns not being for sale, and the host rejecting shots that are too fast or out of range.
- Existing FoodFPS modes and the current Shooter1 solo modes stay unchanged.
