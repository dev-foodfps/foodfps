# Integration rules
- Keep imported Shooter1 gameplay in its own namespace, copied from its solo source; preserve the existing FoodFPS solo implementation for backward compatibility.
- Use the existing FoodFPS server-validated account roles for integrated game controls; never synchronize credentials or add another database.
- Keep weapon identifiers namespaced and convert shots per second explicitly to cooldown seconds to prevent catalog collisions and timing changes.
- Resolve imported loadouts through the shared weapon registry while retaining catalog permission and reload metadata; this keeps owner edits effective without losing restrictions.
- Capture projectile damage at emission so changing loadout slots cannot change a shot already in flight.
- Do not expose Shooter1 multiplayer until its synchronization and damage authority are implemented and tested; local modes must not query legacy multiplayer tables.