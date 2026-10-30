# Integration rules
- Update teasers use a shared portal video player, versioned browser-local dismissal keys and reviewed CDN video assets; pending previews have separate keys so they cannot suppress the completed announcement.
- Economy purchases and claims must use atomic, server-validated RPCs; direct player balance and entitlement writes are prohibited to prevent free rewards.
- Class membership uses regular account passwords and a code-validating RPC; legacy derived-password accounts are retired because class codes are not credentials.
- Tournament winners use server-only verified results; local/client kills must never decide prizes.
- Canvas games release held shooting through global capture and focus-loss handlers; Demolition's match loop must not restart on event/loadout refreshes.
- Fake Admin and Fake Owner use a separate local-only imitation panel with no network, persistence or gameplay callbacks; never include fake ranks in real privilege checks. Real owners assign fake ranks through an owner-validated RPC that preserves existing real roles.
- Keep imported Shooter1 gameplay in its own namespace, copied from its solo source; preserve the existing FoodFPS solo implementation for backward compatibility.
- Use the existing FoodFPS server-validated account roles for integrated game controls; never synchronize credentials or add another database.
- Keep weapon identifiers namespaced and convert shots per second explicitly to cooldown seconds to prevent catalog collisions and timing changes.
- Resolve imported loadouts through the shared weapon registry while retaining catalog permission and reload metadata; this keeps owner edits effective without losing restrictions.
- Capture projectile damage at emission so changing loadout slots cannot change a shot already in flight.
- Do not expose Shooter1 multiplayer until its synchronization and damage authority are implemented and tested; local modes must not query legacy multiplayer tables.
- Shooter1 multiplayer uses the Shooter1 project only for realtime broadcast/presence; accounts, purchases, bans and scores stay in FoodFPS, and the host applies all damage via multiplayer/authority.ts so clients cannot set health.
- Shooter1 gun purchases go through the buy_shooter1_gun server function; the client price table in pricing.ts must mirror it.- Shooter1 PvP messages are signed with per-session ECDSA keys announced in presence; the earliest joiner hosts and checks gun use/bans via FoodFPS RPCs, so clients cannot impersonate others or set health.

- Special events (incl. anniversary and infinite currency) are rows in the live_events table, defined in src/lib/liveEvents.ts; shooter1_can_use_gun and the infinite-currency trigger read the same rows, so keep event ids in sync.- Debug Panel overlays read src/lib/debugFlags.ts every frame; rank-to-access rules live in debugAccess() so game loops never query the database for debug state.
- Player rank tags come from the get_display_ranks server function via useDisplayRanks, because players cannot read other players' roles directly.
- The "To All" voice channel (src/lib/toAllVoice.ts) uses one realtime channel per browser tab that every signed-in visitor joins from App; speakers open send-only WebRTC links to targeted listeners, so audio and TTS never pass through the database.
- All outgoing mic audio goes through createVoiceChanger in src/lib/voiceChanger.ts so the pitch setting applies to every voice channel.
