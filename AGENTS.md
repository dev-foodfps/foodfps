# Integration rules
- Keep imported Shooter1 gameplay in its own namespace, copied from its solo source; preserve the existing FoodFPS solo implementation for backward compatibility.
- Use the existing FoodFPS server-validated account roles for integrated game controls; never synchronize credentials or add another database.
- Keep weapon identifiers namespaced and convert shots per second explicitly to cooldown seconds to prevent catalog collisions and timing changes.
- Resolve imported loadouts through the shared weapon registry while retaining catalog permission and reload metadata; this keeps owner edits effective without losing restrictions.
- Capture projectile damage at emission so changing loadout slots cannot change a shot already in flight.
- Do not expose Shooter1 multiplayer until its synchronization and damage authority are implemented and tested; local modes must not query legacy multiplayer tables.
- Shooter1 multiplayer uses the Shooter1 project only for realtime broadcast/presence; accounts, purchases, bans and scores stay in FoodFPS, and the host applies all damage via multiplayer/authority.ts so clients cannot set health.
- Shooter1 gun purchases go through the buy_shooter1_gun server function; the client price table in pricing.ts must mirror it.- Shooter1 PvP messages are signed with per-session ECDSA keys announced in presence; the earliest joiner hosts and checks gun use/bans via FoodFPS RPCs, so clients cannot impersonate others or set health.
- The anniversary event window lives in src/lib/anniversaryEvent.ts and is mirrored in the shooter1_can_use_gun SQL function; change both together so PvP hosts accept event-unlocked guns.
