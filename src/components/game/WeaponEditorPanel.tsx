import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Swords, Trash2, Save, Edit2, Power } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface CustomWeapon {
  id: string;
  weapon_key: string | null;
  name: string;
  description: string | null;
  damage: number;
  fire_rate: number;
  ammo: number;
  spread: number;
  bullets_per_shot: number;
  bullet_speed: number;
  color: string;
  is_melee: boolean;
  game_mode: string | null;
  price_coins: number;
  price_gems: number;
  is_active: boolean;
  is_enabled: boolean;
  is_default: boolean;
  created_at: string;
}


const slugifyWeaponKey = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_")
    .slice(0, 48);

export const WeaponEditorPanel = () => {
  const [weapons, setWeapons] = useState<CustomWeapon[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingWeapon, setEditingWeapon] = useState<CustomWeapon | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [damage, setDamage] = useState("50");
  const [description, setDescription] = useState("");
  const [fireRate, setFireRate] = useState("0.2");
  const [ammoCount, setAmmoCount] = useState("30");
  const [spread, setSpread] = useState("5");
  const [bulletsPerShot, setBulletsPerShot] = useState("1");
  const [bulletSpeed, setBulletSpeed] = useState("400");
  const [color, setColor] = useState("#FFB84D");
  const [isMelee, setIsMelee] = useState(false);
  const [gameMode, setGameMode] = useState<string>("all");
  const [priceCoins, setPriceCoins] = useState("100");
  const [priceGems, setPriceGems] = useState("0");

  useEffect(() => {
    loadWeapons();
  }, []);

  const loadWeapons = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("custom_weapons" as any)
        .select("*")
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (data) setWeapons(data as unknown as CustomWeapon[]);
    } catch (error) {
      console.error("Error loading weapons:", error);
      toast.error("Failed to load weapons");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setName("");
    setDamage("50");
    setDescription("");
    setFireRate("0.2");
    setAmmoCount("30");
    setSpread("5");
    setBulletsPerShot("1");
    setBulletSpeed("400");
    setColor("#FFB84D");
    setIsMelee(false);
    setGameMode("all");
    setPriceCoins("100");
    setPriceGems("0");
    setEditingWeapon(null);
  };

  // Sync the weapon to shop_items so it appears as a normal weapon in the shop.
  // Identified by item_type='weapon' + item_id = weapon_key (default) or weapon uuid (custom).
  const syncShopItem = async (
    weapon: { id: string; weapon_key: string | null; name: string; price_coins: number; price_gems: number; is_default: boolean; is_enabled: boolean; is_active: boolean }
  ) => {
    const itemId = weapon.weapon_key || weapon.id;
    const shouldList = weapon.is_active && weapon.is_enabled && (weapon.price_coins > 0 || weapon.price_gems > 0);

    // Look up existing shop row
    const { data: existing } = await supabase
      .from("shop_items")
      .select("id")
      .eq("item_type", "weapon")
      .eq("item_id", itemId)
      .maybeSingle();

    if (!shouldList) {
      // Disable any existing shop entry rather than deleting (preserves history)
      if (existing) {
        await supabase.from("shop_items").update({ is_active: false }).eq("id", existing.id);
      }
      return;
    }

    const payload = {
      item_type: "weapon",
      item_id: itemId,
      name: weapon.name,
      description: (weapon as any).description?.trim() || (weapon.is_default ? `Default weapon: ${weapon.name}` : `Custom weapon: ${weapon.name}`),
      price_coins: weapon.price_coins,
      price_gems: weapon.price_gems,
      price_gold: 0,
      is_active: true,
    };

    if (existing) {
      const { error } = await supabase.from("shop_items").update(payload).eq("id", existing.id);
      if (error) console.warn("syncShopItem update failed", error);
    } else {
      const { error } = await supabase.from("shop_items").insert(payload);
      if (error) console.warn("syncShopItem insert failed", error);
    }
  };

  const resolveUniqueWeaponKey = async (baseName: string, currentWeaponId?: string): Promise<string> => {
    const base = slugifyWeaponKey(baseName) || "custom_weapon";
    const { data } = await supabase
      .from("custom_weapons" as any)
      .select("id, weapon_key")
      .ilike("weapon_key", `${base}%`);

    const usedKeys = new Set((data || [])
      .filter((row: any) => !currentWeaponId || row.id !== currentWeaponId)
      .map((row: any) => row.weapon_key)
      .filter(Boolean));

    if (!usedKeys.has(base)) return base;

    let suffix = 2;
    while (usedKeys.has(`${base}_${suffix}`)) suffix += 1;
    return `${base}_${suffix}`;
  };

  const saveWeapon = async () => {
    if (!name.trim()) {
      toast.error("Please enter a weapon name");
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Not signed in");
        setLoading(false);
        return;
      }

      const weaponData = {
        name: name.trim(),
        damage: parseInt(damage) || 50,
        description: description.trim() || null,
        fire_rate: parseFloat(fireRate) || 0.2,
        ammo: parseInt(ammoCount) || 30,
        spread: parseFloat(spread) || 5,
        bullets_per_shot: Math.max(1, Math.min(20, parseInt(bulletsPerShot) || 1)),
        bullet_speed: parseFloat(bulletSpeed) || 400,
        color: color,
        is_melee: isMelee,
        game_mode: gameMode === "all" ? null : gameMode,
        price_coins: parseInt(priceCoins) || 0,
        price_gems: parseInt(priceGems) || 0,
        is_active: true,
      };

      if (editingWeapon) {
        const resolvedWeaponKey = editingWeapon.weapon_key || await resolveUniqueWeaponKey(weaponData.name, editingWeapon.id);
        const { error } = await supabase
          .from("custom_weapons" as any)
          .update({ ...weaponData, weapon_key: resolvedWeaponKey })
          .eq("id", editingWeapon.id);

        if (error) throw error;

        await syncShopItem({
          id: editingWeapon.id,
          weapon_key: resolvedWeaponKey,
          name: weaponData.name,
          price_coins: weaponData.price_coins,
          price_gems: weaponData.price_gems,
          is_default: editingWeapon.is_default,
          is_enabled: editingWeapon.is_enabled,
          is_active: true,
        });

        toast.success("Weapon updated!");
      } else {
        const { data: inserted, error } = await supabase
          .from("custom_weapons" as any)
          .insert({
            ...weaponData,
            weapon_key: await resolveUniqueWeaponKey(weaponData.name),
            created_by: user.id,
            is_enabled: true,
            is_default: false,
          })
          .select("id, weapon_key")
          .maybeSingle();

        if (error) throw error;

        if (inserted) {
          await syncShopItem({
            id: (inserted as any).id,
            weapon_key: (inserted as any).weapon_key ?? null,
            name: weaponData.name,
            price_coins: weaponData.price_coins,
            price_gems: weaponData.price_gems,
            is_default: false,
            is_enabled: true,
            is_active: true,
          });
        }

        toast.success("Weapon created and added to shop!");
      }

      resetForm();
      loadWeapons();
    } catch (error: any) {
      console.error("Error saving weapon:", error);
      toast.error(error?.message || "Failed to save weapon");
    } finally {
      setLoading(false);
    }
  };

  const deleteWeapon = async (weapon: CustomWeapon) => {
    if (weapon.is_default) {
      toast.error("Default weapons cannot be deleted. Use the disable toggle instead.");
      return;
    }
    try {
      // Remove any matching shop listing
      const itemId = weapon.weapon_key || weapon.id;
      await supabase
        .from("shop_items")
        .delete()
        .eq("item_type", "weapon")
        .eq("item_id", itemId);

      const { error } = await supabase
        .from("custom_weapons" as any)
        .delete()
        .eq("id", weapon.id);

      if (error) throw error;
      toast.success("Weapon deleted!");
      loadWeapons();
    } catch (error: any) {
      console.error("Error deleting weapon:", error);
      toast.error(error?.message || "Failed to delete weapon");
    }
  };

  const toggleEnabled = async (weapon: CustomWeapon) => {
    const newEnabled = !weapon.is_enabled;
    try {
      const { error } = await supabase
        .from("custom_weapons" as any)
        .update({ is_enabled: newEnabled })
        .eq("id", weapon.id);
      if (error) throw error;

      // Also reflect in shop listing
      await syncShopItem({
        id: weapon.id,
        weapon_key: weapon.weapon_key,
        name: weapon.name,
        price_coins: weapon.price_coins,
        price_gems: weapon.price_gems,
        is_default: weapon.is_default,
        is_enabled: newEnabled,
        is_active: weapon.is_active,
      });

      toast.success(newEnabled ? `${weapon.name} enabled` : `${weapon.name} disabled (skipped in Gun Game, hidden from shop)`);
      loadWeapons();
    } catch (error: any) {
      console.error("Error toggling weapon:", error);
      toast.error(error?.message || "Failed to toggle weapon");
    }
  };

  const editWeapon = (weapon: CustomWeapon) => {
    setEditingWeapon(weapon);
    setName(weapon.name);
    setDamage(weapon.damage.toString());
    setDescription(weapon.description || "");
    setFireRate(weapon.fire_rate.toString());
    setAmmoCount(weapon.ammo.toString());
    setSpread(weapon.spread.toString());
    setBulletsPerShot((weapon.bullets_per_shot || 1).toString());
    setBulletSpeed(weapon.bullet_speed.toString());
    setColor(weapon.color);
    setIsMelee(weapon.is_melee);
    setGameMode(weapon.game_mode || "all");
    setPriceCoins(weapon.price_coins.toString());
    setPriceGems(weapon.price_gems.toString());
  };

  const defaults = weapons.filter(w => w.is_default);
  const customs = weapons.filter(w => !w.is_default);

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Swords className="w-4 h-4 text-primary" />
          {editingWeapon
            ? `Edit Weapon: ${editingWeapon.name}${editingWeapon.is_default ? " (default)" : ""}`
            : "Create New Weapon"}
        </h3>

        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <Label>Weapon Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Thunder Blaster"
            />
          </div>
          <div className="col-span-2">
            <Label>Description</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short flavor text or gameplay note" maxLength={180} />
          </div>

          <div>
            <Label>Damage</Label>
            <Input
              type="number"
              value={damage}
              onChange={(e) => setDamage(e.target.value)}
              min="1"
              max="500"
            />
          </div>

          <div>
            <Label>Fire Rate (seconds)</Label>
            <Input
              type="number"
              value={fireRate}
              onChange={(e) => setFireRate(e.target.value)}
              step="0.01"
              min="0.01"
              max="5"
            />
          </div>

          <div>
            <Label>Ammo Count</Label>
            <Input
              type="number"
              value={ammoCount}
              onChange={(e) => setAmmoCount(e.target.value)}
              min="1"
              max="999"
            />
          </div>

          <div>
            <Label>Spread (degrees)</Label>
            <Input
              type="number"
              value={spread}
              onChange={(e) => setSpread(e.target.value)}
              min="0"
              max="90"
            />
          </div>
          <div>
            <Label>Bullets per Shot</Label>
            <Input type="number" value={bulletsPerShot} onChange={(e) => setBulletsPerShot(e.target.value)} min="1" max="20" />
          </div>

          <div>
            <Label>Bullet Speed</Label>
            <Input
              type="number"
              value={bulletSpeed}
              onChange={(e) => setBulletSpeed(e.target.value)}
              min="0"
              max="2000"
            />
          </div>

          <div>
            <Label>Bullet Color</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-12 h-10 p-1"
              />
              <Input
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="#FFB84D"
                className="flex-1"
              />
            </div>
          </div>

          <div>
            <Label>Weapon Type</Label>
            <Select value={isMelee ? "melee" : "ranged"} onValueChange={(v) => setIsMelee(v === "melee")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ranged">Ranged</SelectItem>
                <SelectItem value="melee">Melee</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Game Mode</Label>
            <Select value={gameMode} onValueChange={setGameMode}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modes</SelectItem>
                <SelectItem value="solo">Solo Only</SelectItem>
                <SelectItem value="ranked">Ranked Only</SelectItem>
                <SelectItem value="boss">Boss Mode Only</SelectItem>
                <SelectItem value="youvsme">You vs Me Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Price (Coins)</Label>
            <Input
              type="number"
              value={priceCoins}
              onChange={(e) => setPriceCoins(e.target.value)}
              min="0"
            />
          </div>

          <div>
            <Label>Price (Gems)</Label>
            <Input
              type="number"
              value={priceGems}
              onChange={(e) => setPriceGems(e.target.value)}
              min="0"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <Button onClick={saveWeapon} disabled={loading} className="flex-1 gap-2">
            <Save className="w-4 h-4" />
            {editingWeapon ? "Update Weapon" : "Create Weapon"}
          </Button>
          {editingWeapon && (
            <Button variant="outline" onClick={resetForm}>
              Cancel
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Tip: New weapons with a coin or gem price are automatically added to the shop. Disabled weapons are skipped in Gun Game and hidden from the shop &amp; inventory picker.
        </p>
      </Card>

      <Card className="p-4">
        <h3 className="font-semibold mb-3">Default Weapons ({defaults.length})</h3>
        <p className="text-xs text-muted-foreground mb-2">Edit stats or disable. Disabled defaults are skipped in Gun Game and replaced in normal modes.</p>
        <ScrollArea className="h-[260px]">
          {loading ? (
            <div className="flex justify-center p-4">
              <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : defaults.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">No default weapons seeded yet</p>
          ) : (
            <div className="space-y-2">
              {defaults.map((weapon) => (
                <div key={weapon.id} className={`flex items-center justify-between p-3 bg-secondary/50 rounded-lg ${!weapon.is_enabled ? "opacity-50" : ""}`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-4 h-4 rounded shrink-0" style={{ backgroundColor: weapon.color }} />
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        {weapon.name}{" "}
                        {weapon.weapon_key && <span className="text-xs text-muted-foreground">({weapon.weapon_key})</span>}
                        {!weapon.is_enabled && <Badge variant="destructive" className="ml-2 text-[10px]">Disabled</Badge>}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {weapon.damage} DMG | {weapon.is_melee ? "Melee" : "Ranged"} | {weapon.ammo} ammo | {weapon.fire_rate}s
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Switch checked={weapon.is_enabled} onCheckedChange={() => toggleEnabled(weapon)} aria-label="Enabled" />
                    <Button size="icon" variant="ghost" onClick={() => editWeapon(weapon)}>
                      <Edit2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </Card>

      <Card className="p-4">
        <h3 className="font-semibold mb-3">Custom Weapons ({customs.length})</h3>
        <ScrollArea className="h-[200px]">
          {loading ? (
            <div className="flex justify-center p-4">
              <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : customs.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">No custom weapons yet</p>
          ) : (
            <div className="space-y-2">
              {customs.map((weapon) => (
                <div key={weapon.id} className={`flex items-center justify-between p-3 bg-secondary/50 rounded-lg ${!weapon.is_enabled ? "opacity-50" : ""}`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-4 h-4 rounded shrink-0" style={{ backgroundColor: weapon.color }} />
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        {weapon.name}
                        {!weapon.is_enabled && <Badge variant="destructive" className="ml-2 text-[10px]">Disabled</Badge>}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {weapon.damage} DMG | {weapon.is_melee ? "Melee" : "Ranged"} | {weapon.ammo} ammo | {weapon.fire_rate}s
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Switch checked={weapon.is_enabled} onCheckedChange={() => toggleEnabled(weapon)} aria-label="Enabled" />
                    <Button size="icon" variant="ghost" onClick={() => editWeapon(weapon)}>
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteWeapon(weapon)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </Card>
    </div>
  );
};
