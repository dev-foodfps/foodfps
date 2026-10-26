import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Ticket, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const RedeemCodeInput = () => {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const redeemCode = async () => {
    if (loading) return;
    if (!code.trim()) {
      toast.error("Please enter a code");
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please log in to redeem codes");
        return;
      }

      const { data, error } = await supabase.rpc("redeem_reward_code", { _code: code });
      if (error) throw error;
      const reward = data as { reward_type: string; reward_value: number };
      toast.success(`Received ${reward.reward_value} ${reward.reward_type}!`);
      window.dispatchEvent(new Event("currency-updated"));
      setCode("");
    } catch (error) {
      console.error("Error redeeming code:", error);
      toast.error("Failed to redeem code");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-4 space-y-3">
      <h3 className="font-semibold flex items-center gap-2">
        <Ticket className="w-4 h-4 text-primary" />
        Redeem Code
      </h3>
      <div className="flex gap-2">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Enter code..."
          maxLength={16}
          onKeyDown={(e) => e.key === "Enter" && redeemCode()}
        />
        <Button onClick={redeemCode} disabled={loading} className="gap-1">
          <Check className="w-4 h-4" />
          {loading ? "..." : "Redeem"}
        </Button>
      </div>
    </Card>
  );
};
