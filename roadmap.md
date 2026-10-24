# Requested work
- [x] Replace terms PDF; require every player to accept the new version; opening PDF optional. Acceptance rules pass automated tests.
- [x] Remove outbound account credential synchronization from FoodFPS login/signup.
- [x] Import Shooter1 local Solo 3D, Hazard Mayhem, and Spectator modes, not its unrelated website or databases.
- [x] Connect ranged weapon sets with namespaced identifiers and explicit timing conversion; retain existing FoodFPS defaults and owner-only restrictions. Melee is not converted into guns.
- [x] Add Shooter1 gameplay management using existing FoodFPS admin/owner roles.
- [x] Test acceptance, weapon adapters and role helpers with automated regressions.
- [x] Verify signed-in Solo 3D startup, Escape pause/resume, admin controls, unlocked pistol ammunition (20/20), and return to menu with no runtime errors. Shared-loadout and other-mode playthroughs are not yet fully verified.
- [ ] Expose Shooter1 multiplayer only after synchronization and authoritative damage are implemented and tested. Blocked by the integration rule prohibiting exposure of incomplete multiplayer.