export function ownedRecordingPieces<T extends { user_id: string }>(pieces: T[], requestedUserId?: string): T[] {
  const owner = requestedUserId ?? pieces[0]?.user_id;
  if (!owner || pieces.some(piece => piece.user_id !== owner)) return [];
  return pieces;
}