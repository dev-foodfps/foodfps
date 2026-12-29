import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { User, Camera, Save, Trophy, Swords, Medal, ShieldAlert, Pencil } from "lucide-react";

const RANK_OPTIONS = [
  "rookie", "iron", "bronze", "silver", "gold", "platinum", "diamond",
  "master", "grandmaster", "champion", "pro", "legend", "mythic",
  "immortal", "titan", "apex", "transcendent",
];
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useHelperUsers } from "@/hooks/useHelperUsers";

interface PlayerProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId?: string;
  viewOnly?: boolean;
}

interface ProfileData {
  username: string;
  bio: string | null;
  avatar_url: string | null;
  total_score: number;
  ranked_rank: string | null;
  ranked_tier: number | null;
}

const RANK_COLORS: Record<string, string> = {
  bronze: "text-orange-600",
  gold: "text-yellow-500",
  diamond: "text-blue-400",
  pro: "text-purple-500",
};

export const PlayerProfileModal = ({
  open,
  onOpenChange,
  userId,
  viewOnly = false,
}: PlayerProfileModalProps) => {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [bio, setBio] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);

  const [offending, setOffending] = useState(false);
  const [viewerUserId, setViewerUserId] = useState<string | null>(null);
  const [canOffend, setCanOffend] = useState(false);
  const [offendReason, setOffendReason] = useState<string>("other");

  const [editScore, setEditScore] = useState<string>("0");
  const [editRank, setEditRank] = useState<string>("unranked");
  const [editTier, setEditTier] = useState<number>(1);
  const [savingStats, setSavingStats] = useState(false);
  const isHelper = useHelperUsers([userId]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      void loadProfile();
      void loadViewerUser();
    }
  }, [open, userId]);

  const loadProfile = async () => {
    setLoading(true);

    try {
      let targetUserId = userId;

      if (!targetUserId) {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) return;

        targetUserId = user.id;
      }

      const { data } = await supabase
        .from("profiles")
        .select("username, bio, avatar_url, total_score, ranked_rank, ranked_tier")
        .eq("user_id", targetUserId)
        .single();

      if (data) {
        setProfile(data);
        setBio(data.bio || "");
        setEditScore(String(data.total_score ?? 0));
        setEditRank(data.ranked_rank || "unranked");
        setEditTier(data.ranked_tier || 1);
      }
    } catch (error) {
      console.error("Error loading profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image too large (max 2MB)");
      return;
    }

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }

    setUploading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const fileExt = file.name.split(".").pop();
      const fileName = `${user.id}/avatar.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(fileName);

      const avatarUrl = urlData.publicUrl + `?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: avatarUrl })
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      setProfile((prev) =>
        prev ? { ...prev, avatar_url: avatarUrl } : null
      );

      toast.success("Avatar updated!");
    } catch (error) {
      console.error("Error uploading avatar:", error);
      toast.error("Failed to upload avatar");
    } finally {
      setUploading(false);
    }
  };

  const saveBio = async () => {
    setSaving(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { error } = await supabase
        .from("profiles")
        .update({ bio: bio.trim() || null })
        .eq("user_id", user.id);

      if (error) throw error;

      setProfile((prev) =>
        prev ? { ...prev, bio: bio.trim() || null } : null
      );

      toast.success("Bio saved!");
    } catch (error) {
      console.error("Error saving bio:", error);
      toast.error("Failed to save bio");
    } finally {
      setSaving(false);
    }
  };

  const loadViewerUser = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    setViewerUserId(user?.id || null);

    if (!user) {
      setCanOffend(false);
      return;
    }

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const allowed = (roles || []).some((r: any) =>
      ["moderator", "admin", "owner"].includes(r.role)
    );
    setCanOffend(allowed);
  };

  const handleOffend = async () => {
    if (!userId || !viewerUserId) return;

    if (userId === viewerUserId) {
      toast.error("You can't offend yourself.");
      return;
    }

    if (!canOffend) {
      toast.error("Only moderators and above can offend players.");
      return;
    }

    setOffending(true);

    try {
      const { error: offendError } = await supabase.from("offends" as any).insert({
        offender_id: userId,
        offended_by: viewerUserId,
        reason: `Offend (${offendReason})`,
      });

      if (offendError) throw offendError;

      const { count, error: countError } = await supabase
        .from("offends" as any)
        .select("id", { count: "exact", head: true })
        .eq("offender_id", userId);

      if (countError) throw countError;

      const totalOffends = count || 0;

      if (totalOffends >= 2) {
        // Look up the ban duration for this reason (macros=336h, alt=168h, etc.)
        const { data: hoursData } = await (supabase.rpc as any)(
          "get_ban_hours_for_reason",
          { _reason: offendReason }
        );
        const hours = Number(hoursData) || 336;
        const expiresAt = new Date(Date.now() + hours * 3600 * 1000);

        const { error: banError } = await supabase.from("bans").insert({
          user_id: userId,
          banned_by: viewerUserId,
          hours,
          expires_at: expiresAt.toISOString(),
          reason: `Banned after 2 offends (${offendReason}) — ${Math.round(hours / 24)} day(s).`,
        });

        if (banError) throw banError;

        toast.success(`Player banned for ${Math.round(hours / 24)} day(s) (${offendReason}).`);
      } else {
        toast.success(`Offend recorded (${totalOffends}/2) — reason: ${offendReason}.`);
      }
    } catch (error: any) {
      console.error("Error submitting offend:", error);
      toast.error(error?.message || "Failed to submit offend");
    } finally {
      setOffending(false);
    }
  };

  const handleSaveStats = async () => {
    if (!userId || !canOffend) return;

    const score = parseInt(editScore, 10);
    if (isNaN(score) || score < 0) {
      toast.error("Score must be 0 or greater.");
      return;
    }

    setSavingStats(true);

    try {
      const { error } = await (supabase.rpc as any)("admin_set_player_stats", {
        _target_user_id: userId,
        _total_score: score,
        _ranked_rank: editRank === "unranked" ? null : editRank,
        _ranked_tier: editRank === "unranked" ? null : editTier,
      });

      if (error) throw error;

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              total_score: score,
              ranked_rank: editRank === "unranked" ? null : editRank,
              ranked_tier: editRank === "unranked" ? null : editTier,
            }
          : null
      );

      toast.success("Score and rank updated!");
    } catch (error: any) {
      console.error("Error saving stats:", error);
      toast.error(error?.message || "Failed to update stats");
    } finally {
      setSavingStats(false);
    }
  };

  const getRankDisplay = () => {
    if (!profile?.ranked_rank || !profile?.ranked_tier) return null;

    const rankName =
      profile.ranked_rank.charAt(0).toUpperCase() +
      profile.ranked_rank.slice(1);

    const tierDisplay =
      profile.ranked_rank === "pro"
        ? ""
        : ` ${
            ["I", "II", "III", "IV", "V"][
              profile.ranked_tier - 1
            ] || profile.ranked_tier
          }`;

    return (
      <Badge
        className={`${RANK_COLORS[profile.ranked_rank]} bg-transparent border`}
      >
        <Medal className="w-3 h-3 mr-1" />
        {rankName}
        {tierDisplay}
      </Badge>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="w-5 h-5 text-primary" />
            {viewOnly ? "Player Profile" : "My Profile"}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center p-8">
            <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        ) : profile ? (
          <div className="space-y-6">
            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                <Avatar className="w-24 h-24 border-4 border-primary">
                  <AvatarImage src={profile.avatar_url || undefined} />

                  <AvatarFallback className="text-2xl bg-gradient-to-br from-orange-400 to-red-400 text-white">
                    {profile.username.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                {!viewOnly && (
                  <Button
                    size="icon"
                    variant="secondary"
                    className="absolute -bottom-2 -right-2 rounded-full w-8 h-8"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? (
                      <div className="animate-spin w-4 h-4 border-2 border-primary border-t-transparent rounded-full" />
                    ) : (
                      <Camera className="w-4 h-4" />
                    )}
                  </Button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />
              </div>

              <div className="text-center">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <h3 className="text-xl font-bold">{profile.username}</h3>
                  {isHelper(userId) && <Badge className="border-amber-400/50 bg-amber-500/15 text-amber-500 font-bold tracking-wide">HELPER</Badge>}
                </div>
                {getRankDisplay()}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Card className="p-3 text-center">
                <Trophy className="w-5 h-5 mx-auto mb-1 text-yellow-500" />

                <p className="text-lg font-bold">
                  {profile.total_score.toLocaleString()}
                </p>

                <p className="text-xs text-muted-foreground">
                  Total Score
                </p>
              </Card>

              <Card className="p-3 text-center">
                <Swords className="w-5 h-5 mx-auto mb-1 text-red-500" />

                <p className="text-lg font-bold">
                  {profile.ranked_rank ? "Ranked" : "Unranked"}
                </p>

                <p className="text-xs text-muted-foreground">Status</p>
              </Card>
            </div>

            {viewOnly && userId && canOffend && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Label className="text-xs whitespace-nowrap">Reason:</Label>
                  <select
                    value={offendReason}
                    onChange={(e) => setOffendReason(e.target.value)}
                    className="flex-1 bg-background border rounded px-2 py-1 text-sm"
                  >
                    <option value="bio_change">Offensive bio change (14h)</option>
                    <option value="macros">Macros (14d)</option>
                    <option value="alt">Alt account (7d)</option>
                    <option value="bugs">Bug exploit, small (14d)</option>
                    <option value="bugs_big">Bug exploit, severe (60d)</option>
                    <option value="cheating">Cheating (14d)</option>
                    <option value="spam">Spam (24h)</option>
                    <option value="toxicity">Toxicity (72h)</option>
                    <option value="other">Other (14d)</option>
                  </select>
                </div>
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={handleOffend}
                  disabled={
                    offending ||
                    !viewerUserId ||
                    userId === viewerUserId
                  }
                >
                  {offending ? (
                    <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <>
                      <ShieldAlert className="w-4 h-4 mr-2" />
                      Offend Player
                    </>
                  )}
                </Button>

                <div className="border-t pt-3 mt-2 space-y-2">
                  <Label className="text-xs font-semibold flex items-center gap-1">
                    <Pencil className="w-3 h-3" /> Edit Score & Rank
                  </Label>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs whitespace-nowrap">Score:</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editScore}
                      onChange={(e) => setEditScore(e.target.value)}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs whitespace-nowrap">Rank:</Label>
                    <select
                      value={editRank}
                      onChange={(e) => setEditRank(e.target.value)}
                      className="flex-1 bg-background border rounded px-2 py-1 text-sm"
                    >
                      <option value="unranked">Unranked</option>
                      {RANK_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r.charAt(0).toUpperCase() + r.slice(1)}
                        </option>
                      ))}
                    </select>
                    {editRank !== "unranked" && (
                      <select
                        value={editTier}
                        onChange={(e) => setEditTier(parseInt(e.target.value, 10))}
                        className="bg-background border rounded px-2 py-1 text-sm"
                      >
                        {Array.from({ length: 10 }, (_, i) => i + 1).map((t) => (
                          <option key={t} value={t}>
                            Tier {t}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={handleSaveStats}
                    disabled={savingStats || !viewerUserId || userId === viewerUserId}
                  >
                    {savingStats ? (
                      <div className="animate-spin w-4 h-4 border-2 border-primary border-t-transparent rounded-full" />
                    ) : (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Save Score & Rank
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Bio</Label>

              {viewOnly ? (
                <p className="text-sm text-muted-foreground p-3 bg-muted rounded-lg min-h-[80px]">
                  {profile.bio || "No bio set"}
                </p>
              ) : (
                <>
                  <Textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell others about yourself..."
                    rows={3}
                    maxLength={200}
                  />

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      {bio.length}/200
                    </span>

                    <Button
                      size="sm"
                      onClick={saveBio}
                      disabled={saving}
                    >
                      {saving ? (
                        <>
                          <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4 mr-2" />
                          Save Bio
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <p className="text-center text-muted-foreground">
            Failed to load profile
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
};
