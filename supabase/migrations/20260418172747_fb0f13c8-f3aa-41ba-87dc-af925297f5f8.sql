-- Add weapon_key for stable identifier and is_enabled for disabling
ALTER TABLE public.custom_weapons
  ADD COLUMN IF NOT EXISTS weapon_key text,
  ADD COLUMN IF NOT EXISTS is_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;

-- Unique key (allows nulls for legacy rows)
CREATE UNIQUE INDEX IF NOT EXISTS custom_weapons_weapon_key_unique
  ON public.custom_weapons (weapon_key) WHERE weapon_key IS NOT NULL;

-- Seed the 22 default weapons (one row per default key) using a system uuid for created_by.
-- We use the all-zero uuid since there's no specific user. RLS already permits everyone to read active rows.
DO $$
DECLARE
  sys_uuid uuid := '00000000-0000-0000-0000-000000000000';
BEGIN
  INSERT INTO public.custom_weapons (weapon_key, name, damage, fire_rate, ammo, spread, bullet_speed, color, is_melee, is_default, is_active, is_enabled, created_by)
  VALUES
    ('pistol','Pistol',40,0.18,10,10,420,'#FFB84D',false,true,true,true,sys_uuid),
    ('shotgun','Shotgun',25,0.5,6,40,380,'#FF6B6B',false,true,true,true,sys_uuid),
    ('sword','Sword',80,0.4,999,0,0,'#C0C0C0',true,true,true,true,sys_uuid),
    ('rifle','Rifle',35,0.12,30,5,600,'#8B7355',false,true,true,true,sys_uuid),
    ('sniper','Sniper',120,1.0,5,0,800,'#A6FFB3',false,true,true,true,sys_uuid),
    ('smg','SMG',25,0.08,40,15,480,'#FFD700',false,true,true,true,sys_uuid),
    ('knife','Knife',50,0.2,999,0,0,'#888888',true,true,true,true,sys_uuid),
    ('rpg','RPG',200,2.5,3,0,300,'#FF00FF',false,true,true,true,sys_uuid),
    ('axe','Axe',100,0.6,999,0,0,'#8B4513',true,true,true,true,sys_uuid),
    ('flamethrower','Flamethrower',15,0.03,200,25,200,'#FF4500',false,true,true,true,sys_uuid),
    ('minigun','Minigun',20,0.05,100,20,500,'#6BAFFF',false,true,true,true,sys_uuid),
    ('railgun','Railgun',250,1.8,4,0,1200,'#00FFFF',false,true,true,true,sys_uuid),
    ('crossbow','Crossbow',90,0.8,8,2,700,'#A0522D',false,true,true,true,sys_uuid),
    ('laser_pistol','Laser Pistol',45,0.15,15,3,900,'#FF1493',false,true,true,true,sys_uuid),
    ('grenade_launcher','Grenade Launcher',180,1.5,4,8,250,'#228B22',false,true,true,true,sys_uuid),
    ('katana','Katana',110,0.3,999,0,0,'#DC143C',true,true,true,true,sys_uuid),
    ('dual_pistols','Dual Pistols',30,0.1,20,18,420,'#DAA520',false,true,true,true,sys_uuid),
    ('plasma_rifle','Plasma Rifle',55,0.2,25,6,650,'#7B68EE',false,true,true,true,sys_uuid),
    ('boomerang','Boomerang',70,0.7,999,0,350,'#FF8C00',false,true,true,true,sys_uuid),
    ('whip','Whip',65,0.35,999,0,0,'#8B0000',true,true,true,true,sys_uuid),
    ('freeze_ray','Freeze Ray',20,0.12,30,12,400,'#ADD8E6',false,true,true,true,sys_uuid),
    ('harpoon_gun','Harpoon Gun',160,1.2,3,0,550,'#4682B4',false,true,true,true,sys_uuid)
  ON CONFLICT (weapon_key) WHERE weapon_key IS NOT NULL DO NOTHING;
END $$;

-- Realtime so editor changes propagate
ALTER PUBLICATION supabase_realtime ADD TABLE public.custom_weapons;