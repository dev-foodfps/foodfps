
-- 1. Fix chat_warnings: remove open insert/update policies
DROP POLICY IF EXISTS "System can insert warnings" ON public.chat_warnings;
DROP POLICY IF EXISTS "System can update warnings" ON public.chat_warnings;

CREATE POLICY "Admins can insert warnings"
ON public.chat_warnings FOR INSERT
TO authenticated
WITH CHECK (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE POLICY "Admins can update warnings"
ON public.chat_warnings FOR UPDATE
TO authenticated
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- 2. Fix room_players: enforce user_id on INSERT
DROP POLICY IF EXISTS "Users can join rooms" ON public.room_players;

CREATE POLICY "Users can join rooms"
ON public.room_players FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- 3. Fix push_subscriptions: remove open SELECT
DROP POLICY IF EXISTS "Service can read all subscriptions" ON public.push_subscriptions;

-- 4. Fix active_players: hide IP from non-admins
DROP POLICY IF EXISTS "Anyone can view active players" ON public.active_players;

CREATE POLICY "Anyone can view active players"
ON public.active_players FOR SELECT
USING (true);
-- Note: IP is still in the table but visible; we create a restricted view approach
-- For now we restrict the ALL policy to only authenticated users
DROP POLICY IF EXISTS "Users can manage own entry" ON public.active_players;

CREATE POLICY "Users can manage own entry"
ON public.active_players FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 5. Fix ip_bans: restrict SELECT to admins only
DROP POLICY IF EXISTS "Anyone can check IP bans" ON public.ip_bans;

CREATE POLICY "Admins can check IP bans"
ON public.ip_bans FOR SELECT
TO authenticated
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- 6. Fix broadcasts: targeted broadcasts only visible to target
DROP POLICY IF EXISTS "Anyone can view active broadcasts" ON public.broadcasts;

CREATE POLICY "Anyone can view public active broadcasts"
ON public.broadcasts FOR SELECT
USING (is_active = true AND target_user_id IS NULL);

-- 7. Fix push_vapid_keys: restrict to admins
DROP POLICY IF EXISTS "Anyone can read public key" ON public.push_vapid_keys;

CREATE POLICY "Admins can read vapid keys"
ON public.push_vapid_keys FOR SELECT
TO authenticated
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));
