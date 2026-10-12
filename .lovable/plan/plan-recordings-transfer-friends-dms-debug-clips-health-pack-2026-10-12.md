# Plan: recordings transfer, friends, DMs, debug clips, health packs

## 1. Recordings transfer error
The transfer fails because the tables don't exist yet in the second database. Fix: run the setup SQL there (provided in chat), then press Transfer again. I will also make the Transfer button show the real error text instead of "non-2xx".

## 2. Friends system (new "Friends" tab in the hub)
- Search by username, send request, accept / decline, remove friend.
- Friends list shows online status (from existing online-players heartbeat) and current game.
- "Join" button: joins a friend's game at any time, when that friend has "Friends can join anytime" turned on (a toggle in the Friends tab). Otherwise the friend can send an "Invite" which appears as a toast + in the Friends tab; accepting joins their room.
- Joining works only for modes that already have rooms (multiplayer / party). For solo modes the Join button is disabled with "Solo game".

## 3. Friend DMs (iMessage/Slack style)
- Inside Friends tab: conversation list on the left, chat on the right with bubbles (mine right / primary color, theirs left / muted), timestamps, live updates.
- Only possible between accepted friends (enforced by database rules, not just the UI).
- "Share clip" button in the chat picks one of your clips; it shows as an inline video bubble the friend can play.
- Existing Messages panel stays unchanged.

## 4. Debug clips (Beta Tester and higher)
- When a Beta Tester / Moderator / Teacher / Admin / Owner clips, the clip is recorded with an overlay on the game picture: exact HP number above each enemy, player HP, red line = enemy's current heading, blue dashed line = predicted path for the next ~1s.
- Applies to the main 2D solo game canvas first (GameCanvas). Other modes keep normal clips (stated limitation; can extend later per mode).

## 5. Health packs
- Pressing H (and a touch button) pauses the game and opens a panel listing the 3 health-pack tiers with how many you own.
- Only bought packs (from player inventory) can be used; using one heals, removes one from inventory, closes the panel and resumes.
- Applies to solo mode (GameCanvas) first, matching where health packs exist today.

## Technical details
- New tables: `friendships` (requester_id, addressee_id, status pending/accepted, unique pair), `friend_messages` (sender_id, recipient_id, content, clip_id nullable, created_at), `friend_settings` (user_id, allow_join_anytime), `game_invites`. RLS via a security-definer `are_friends(a,b)`; grants for authenticated; realtime on messages/invites.
- Clip sharing: friend may read a clip's signed URL only if it was shared to them (storage policy + check via `friend_messages`).
- Debug overlay drawn into the recorded canvas only when the clip recorder flags debug mode for the role; uses existing enemy refs.
- Health packs read/decrement `player_inventory` (item_type health pack); pause uses the existing pause ref.
- Tests: friendship rules (non-friends cannot DM), health pack consumption requires ownership.
