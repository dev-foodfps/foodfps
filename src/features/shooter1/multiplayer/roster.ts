export const MAX_ROOM_PLAYERS = 8;
export type Meta = { id: string; username: string; pub: string; joinedAt: number };

/** Picks the room roster from presence: ids with conflicting keys are dropped, first MAX_ROOM_PLAYERS joiners win. */
export function rosterFromPresence(state: Record<string, Meta[]>): { roster: Meta[]; duplicates: Set<string> } {
  const duplicates = new Set<string>();
  const list: Meta[] = [];
  for (const [id, metas] of Object.entries(state)) {
    const valid = metas.filter(m => m && m.id === id && typeof m.pub === "string");
    if (valid.length === 0) continue;
    if (new Set(valid.map(m => m.pub)).size > 1) { duplicates.add(id); continue; }
    list.push(valid[0]!);
  }
  list.sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
  return { roster: list.slice(0, MAX_ROOM_PLAYERS), duplicates };
}

