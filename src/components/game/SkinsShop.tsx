import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Gem, Coins, Star, Check, Palette, Sparkles, Trash2, Edit2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SkinsShopProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSkinSelect?: (color: string) => void;
  currentSkin?: string;
}

interface Skin {
  id: string;
  name: string;
  color: string;
  price_gems: number;
  price_coins: number;
  price_gold: number;
  is_seasonal: boolean;
  season: string | null;
  image_data?: string | null;
}

interface CustomSkin {
  id: string;
  name: string;
  image_data: string;
  price_gems: number;
  price_coins: number;
  price_gold: number;
  special_power: string | null;
}

interface Currencies {
  gems: number;
  coins: number;
  gold: number;
}

export const SkinsShop = ({ open, onOpenChange, onSkinSelect, currentSkin = "#FFF3D6" }: SkinsShopProps) => {
  const [skins, setSkins] = useState<Skin[]>([]);
  const [customSkins, setCustomSkins] = useState<CustomSkin[]>([]);
  const [ownedSkinIds, setOwnedSkinIds] = useState<Set<string>>(new Set());
  const [ownedCustomSkinIds, setOwnedCustomSkinIds] = useState<Set<string>>(new Set());
  const [currencies, setCurrencies] = useState<Currencies>({ gems: 0, coins: 0, gold: 0 });
  const [loading, setLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [editingSkin, setEditingSkin] = useState<CustomSkin | null>(null);
  const [editName, setEditName] = useState("");
  const [editPriceCoins, setEditPriceCoins] = useState("");
  const [editPriceGems, setEditPriceGems] = useState("");
  const [editPriceGold, setEditPriceGold] = useState("");

  useEffect(() => {
    if (open) {
      loadData();
      checkAdminRole();
    }
  }, [open]);

  const checkAdminRole = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .in("role", ["admin", "owner"]);

    setIsAdmin(!!(data && data.length > 0));
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Load all skins
      const { data: skinsData } = await supabase
        .from("player_skins")
        .select("*")
        .order("price_gems", { ascending: true });

      if (skinsData) setSkins(skinsData);

      // Load custom skins (owner-created)
      const { data: customSkinsData } = await supabase
        .from("custom_skins")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (customSkinsData) setCustomSkins(customSkinsData);

      // Load owned skins
      const { data: ownedData } = await supabase
        .from("player_owned_skins")
        .select("skin_id")
        .eq("user_id", user.id);

      const ownedIds = new Set(ownedData?.map(o => o.skin_id) || []);
      
      // Add default skin as owned
      const defaultSkin = skinsData?.find(s => s.name === "Default");
      if (defaultSkin) ownedIds.add(defaultSkin.id);
      
      setOwnedSkinIds(ownedIds);

      // Load owned custom skins
      const { data: ownedCustomData } = await supabase
        .from("player_custom_skins")
        .select("skin_id")
        .eq("user_id", user.id);

      setOwnedCustomSkinIds(new Set(ownedCustomData?.map(o => o.skin_id) || []));

      // Load currencies
      const { data: currData } = await supabase
        .from("player_currencies")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (currData) {
        setCurrencies({ gems: currData.gems, coins: currData.coins, gold: currData.gold });
      } else {
        setCurrencies({ coins: 0, gems: 0, gold: 0 });
      }
    } catch (error) {
      console.error("Error loading skins:", error);
    } finally {
      setLoading(false);
    }
  };

  const purchaseSkin = async (skin: Skin) => {
    try {
      const { data, error } = await supabase.rpc("purchase_economy_item", { _kind: "skin", _id: skin.id });
      if (error) throw error;
      setCurrencies(data as unknown as Currencies);
      setOwnedSkinIds(prev => new Set([...prev, skin.id]));
      toast.success(`Purchased ${skin.name}!`);
    } catch { toast.error("Purchase failed: check your balance and ownership"); }
  };

  const purchaseCustomSkin = async (skin: CustomSkin) => {
    try {
      const { data, error } = await supabase.rpc("purchase_economy_item", { _kind: "custom_skin", _id: skin.id });
      if (error) throw error;
      setCurrencies(data as unknown as Currencies);
      setOwnedCustomSkinIds(prev => new Set([...prev, skin.id]));
      toast.success(`Purchased ${skin.name}!`);
    } catch { toast.error("Purchase failed: check your balance and ownership"); }
  };

  const selectSkin = (skin: Skin) => {
    if (!ownedSkinIds.has(skin.id) && skin.name !== "Default") {
      toast.error("You don't own this skin!");
      return;
    }
    if (onSkinSelect) {
      if (skin.image_data) {
        onSkinSelect("custom:" + skin.id + ":" + skin.image_data);
        localStorage.setItem("selectedCustomSkin", JSON.stringify({ id: skin.id, imageData: skin.image_data, specialPower: null }));
      } else {
        onSkinSelect(skin.color);
        localStorage.setItem("foodfps_skin", skin.color);
        localStorage.removeItem("selectedCustomSkin");
      }
    }
    toast.success(`Equipped ${skin.name}!`);
  };

  const selectCustomSkin = (skin: CustomSkin) => {
    if (!ownedCustomSkinIds.has(skin.id)) {
      toast.error("You don't own this skin!");
      return;
    }
    if (onSkinSelect) {
      // For custom skins, store the image data as the "color" (will be handled specially in game)
      onSkinSelect(`custom:${skin.id}:${skin.image_data}`);
      localStorage.setItem("selectedCustomSkin", JSON.stringify({ id: skin.id, imageData: skin.image_data, specialPower: skin.special_power }));
    }
    toast.success(`Equipped ${skin.name}!`);
  };

  const deleteCustomSkin = async (skin: CustomSkin) => {
    if (!confirm(`Are you sure you want to delete "${skin.name}"? This cannot be undone.`)) {
      return;
    }

    const { error } = await supabase
      .from("custom_skins")
      .delete()
      .eq("id", skin.id);

    if (error) {
      toast.error("Failed to delete skin");
    } else {
      toast.success("Skin deleted");
      setCustomSkins(prev => prev.filter(s => s.id !== skin.id));
    }
  };

  const startEditingSkin = (skin: CustomSkin) => {
    setEditingSkin(skin);
    setEditName(skin.name);
    setEditPriceCoins(skin.price_coins.toString());
    setEditPriceGems(skin.price_gems.toString());
    setEditPriceGold(skin.price_gold.toString());
  };

  const saveEditedSkin = async () => {
    if (!editingSkin) return;

    const { error } = await supabase
      .from("custom_skins")
      .update({
        name: editName,
        price_coins: parseInt(editPriceCoins) || 0,
        price_gems: parseInt(editPriceGems) || 0,
        price_gold: parseInt(editPriceGold) || 0,
      })
      .eq("id", editingSkin.id);

    if (error) {
      toast.error("Failed to update skin");
    } else {
      toast.success("Skin updated");
      setCustomSkins(prev => prev.map(s => 
        s.id === editingSkin.id 
          ? { ...s, name: editName, price_coins: parseInt(editPriceCoins) || 0, price_gems: parseInt(editPriceGems) || 0, price_gold: parseInt(editPriceGold) || 0 }
          : s
      ));
      setEditingSkin(null);
    }
  };

  const getPrice = (skin: Skin | CustomSkin) => {
    if (skin.price_gems > 0) return { amount: skin.price_gems, type: "gems" as const };
    if (skin.price_coins > 0) return { amount: skin.price_coins, type: "coins" as const };
    if (skin.price_gold > 0) return { amount: skin.price_gold, type: "gold" as const };
    return null;
  };

  const regularSkins = skins.filter(s => !s.is_seasonal);
  const seasonalSkins = skins.filter(s => s.is_seasonal);
  
  // Get current month for highlighting
  const currentMonth = new Date().toLocaleString('en-US', { month: 'long' }).toLowerCase();

  const renderSkinCard = (skin: Skin) => {
    const owned = ownedSkinIds.has(skin.id) || skin.name === "Default";
    const isSelected = currentSkin === skin.color;
    const price = getPrice(skin);

    return (
      <Card
        key={skin.id}
        className={`p-4 cursor-pointer transition-all hover:scale-105 ${isSelected ? "ring-2 ring-primary" : ""}`}
        onClick={() => owned ? selectSkin(skin) : undefined}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-full border-4 border-border shadow-lg overflow-hidden" style={{ backgroundColor: skin.color }}>
            {skin.image_data && <img src={skin.image_data} alt="" className="h-full w-full object-cover" />}
          </div>
          <span className="font-medium text-sm text-center">{skin.name}</span>
          
          {owned ? (
            <Badge variant={isSelected ? "default" : "secondary"} className="gap-1">
              {isSelected ? <><Check className="w-3 h-3" /> Equipped</> : "Owned"}
            </Badge>
          ) : price ? (
            <Button size="sm" onClick={(e) => { e.stopPropagation(); purchaseSkin(skin); }}>
              {price.type === "gems" && <Gem className="w-3 h-3 mr-1 text-purple-400" />}
              {price.type === "coins" && <Coins className="w-3 h-3 mr-1 text-yellow-400" />}
              {price.type === "gold" && <Star className="w-3 h-3 mr-1 text-amber-400" />}
              {price.amount}
            </Button>
          ) : (
            <Badge variant="outline">Free</Badge>
          )}
        </div>
      </Card>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-primary" />
            Skins Shop
            {isAdmin && <Badge variant="outline" className="ml-2">Admin Mode</Badge>}
          </DialogTitle>
          <DialogDescription>
            Purchase and equip skins for your character
          </DialogDescription>
        </DialogHeader>

        {/* Edit Skin Modal */}
        {editingSkin && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <Card className="p-6 w-80 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Edit Skin</h3>
                <Button size="sm" variant="ghost" onClick={() => setEditingSkin(null)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <div className="space-y-3">
                <div>
                  <Label>Name</Label>
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="text-xs">Coins</Label>
                    <Input type="number" value={editPriceCoins} onChange={(e) => setEditPriceCoins(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-xs">Gems</Label>
                    <Input type="number" value={editPriceGems} onChange={(e) => setEditPriceGems(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-xs">Gold</Label>
                    <Input type="number" value={editPriceGold} onChange={(e) => setEditPriceGold(e.target.value)} />
                  </div>
                </div>
                <Button onClick={saveEditedSkin} className="w-full">Save Changes</Button>
              </div>
            </Card>
          </div>
        )}

        {/* Currency display */}
        <div className="flex gap-4 justify-center py-2 border-b border-border">
          <div className="flex items-center gap-2">
            <Gem className="w-5 h-5 text-purple-400" />
            <span className="font-bold">{currencies.gems}</span>
          </div>
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-yellow-400" />
            <span className="font-bold">{currencies.coins}</span>
          </div>
          <div className="flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-400" />
            <span className="font-bold">{currencies.gold}</span>
          </div>
        </div>

        <Tabs defaultValue="regular" className="flex-1 flex flex-col">
          <TabsList className="mx-auto">
            <TabsTrigger value="regular">Regular</TabsTrigger>
            <TabsTrigger value="seasonal">🗓️ Seasonal</TabsTrigger>
            <TabsTrigger value="custom" className="gap-1">
              <Sparkles className="w-3 h-3" /> Custom
            </TabsTrigger>
          </TabsList>

          <TabsContent value="regular" className="flex-1">
            <ScrollArea className="h-[400px]">
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 p-2">
                {regularSkins.map(renderSkinCard)}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="seasonal" className="flex-1">
            <ScrollArea className="h-[400px]">
              {seasonalSkins.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  <p>No seasonal skins available</p>
                </div>
              ) : (
                <div className="space-y-4 p-2">
                  {/* Group by season */}
                  {[...new Set(seasonalSkins.map(s => s.season))].map(season => (
                    <div key={season}>
                      <h3 className="font-bold text-sm mb-2 capitalize flex items-center gap-2">
                        {season === currentMonth && <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded">Current</span>}
                        {season}
                      </h3>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-4">
                        {seasonalSkins.filter(s => s.season === season).map(renderSkinCard)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="custom" className="flex-1">
            <ScrollArea className="h-[400px]">
              {customSkins.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  <Sparkles className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>No custom skins available yet</p>
                  <p className="text-xs mt-1">Owner-created skins will appear here</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 p-2">
                  {customSkins.map(skin => {
                    const owned = ownedCustomSkinIds.has(skin.id);
                    const price = getPrice(skin);

                    return (
                      <Card
                        key={skin.id}
                        className={`p-4 cursor-pointer transition-all hover:scale-105 relative`}
                        onClick={() => owned ? selectCustomSkin(skin) : undefined}
                      >
                        {/* Admin controls */}
                        {isAdmin && (
                          <div className="absolute top-1 right-1 flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 w-6 p-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                startEditingSkin(skin);
                              }}
                            >
                              <Edit2 className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 w-6 p-0 text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteCustomSkin(skin);
                              }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        )}
                        
                        <div className="flex flex-col items-center gap-3">
                          {skin.image_data ? (
                            <img
                              src={skin.image_data}
                              alt={skin.name}
                              className="w-16 h-16 rounded-full border-4 border-border shadow-lg object-cover"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-full border-4 border-border shadow-lg bg-gradient-to-br from-primary to-secondary" />
                          )}
                          <span className="font-medium text-sm text-center">{skin.name}</span>
                          
                          {skin.special_power && (
                            <Badge variant="outline" className="text-xs gap-1">
                              <Sparkles className="w-3 h-3" />
                              {skin.special_power}
                            </Badge>
                          )}
                          
                          {owned ? (
                            <Badge variant="secondary" className="gap-1">
                              <Check className="w-3 h-3" /> Owned
                            </Badge>
                          ) : price ? (
                            <Button size="sm" onClick={(e) => { e.stopPropagation(); purchaseCustomSkin(skin); }}>
                              {price.type === "gems" && <Gem className="w-3 h-3 mr-1 text-purple-400" />}
                              {price.type === "coins" && <Coins className="w-3 h-3 mr-1 text-yellow-400" />}
                              {price.type === "gold" && <Star className="w-3 h-3 mr-1 text-amber-400" />}
                              {price.amount}
                            </Button>
                          ) : (
                            <Badge variant="outline">Free</Badge>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
