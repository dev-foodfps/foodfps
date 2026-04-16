import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";

interface ForgotPasswordModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ForgotPasswordModal = ({ open, onOpenChange }: ForgotPasswordModalProps) => {
  const [step, setStep] = useState<"username" | "question" | "reset">("username");
  const [username, setUsername] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState("");

  const handleLookup = async () => {
    if (!username.trim()) {
      toast.error("Please enter your username");
      return;
    }
    setLoading(true);
    try {
      // Find profile by username
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("user_id, forgot_password_disabled")
        .ilike("username", username.trim())
        .maybeSingle();

      if (profileError || !profile) {
        toast.error("Username not found or recovery question is not set or enabled");
        setLoading(false);
        return;
      }

      if ((profile as any).forgot_password_disabled) {
        toast.error("Password recovery is disabled for this account");
        setLoading(false);
        return;
      }

      // Find recovery question
      const { data: recovery, error: recoveryError } = await supabase
        .from("recovery_questions")
        .select("question")
        .eq("user_id", profile.user_id)
        .maybeSingle();

      if (recoveryError || !recovery) {
        toast.error("User does not exist or recovery is not set or is disabled");
        setLoading(false);
        return;
      }

      setUserId(profile.user_id);
      setQuestion(recovery.question);
      setStep("question");
    } catch {
      toast.error("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAnswer = async () => {
    if (!answer.trim()) {
      toast.error("Please enter your answer");
      return;
    }
    setLoading(true);
    try {
      const { data: recovery } = await supabase
        .from("recovery_questions")
        .select("answer")
        .eq("user_id", userId)
        .single();

      if (!recovery || recovery.answer !== answer.trim().toLowerCase()) {
        toast.error("Incorrect answer");
        setLoading(false);
        return;
      }

      setStep("reset");
    } catch {
      toast.error("Verification failed");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords don't match");
      return;
    }
    setLoading(true);
    try {
      // Use the admin password reset edge function
      const email = `${username.trim()}@foodfps.game`;
      const { data, error } = await supabase.functions.invoke("admin-password-reset", {
        body: { email, newPassword, recoveryOverride: true, targetUserId: userId },
      });

      if (error) throw error;
      toast.success("Password reset! You can now log in.");
      onOpenChange(false);
      resetState();
    } catch (err: any) {
      toast.error(err.message || "Failed to reset password");
    } finally {
      setLoading(false);
    }
  };

  const resetState = () => {
    setStep("username");
    setUsername("");
    setQuestion("");
    setAnswer("");
    setNewPassword("");
    setConfirmPassword("");
    setUserId("");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) resetState();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-primary" />
            Forgot Password
          </DialogTitle>
        </DialogHeader>

        {step === "username" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Enter your username to recover your account.</p>
            <div className="space-y-2">
              <Label>Username</Label>
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                onKeyDown={(e) => e.key === "Enter" && handleLookup()}
              />
            </div>
            <Button onClick={handleLookup} disabled={loading} className="w-full">
              {loading ? "Looking up..." : "Next"}
            </Button>
          </div>
        )}

        {step === "question" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Answer your security question:</p>
            <p className="font-medium text-sm">{question}</p>
            <div className="space-y-2">
              <Label>Your Answer</Label>
              <Input
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type your answer..."
                onKeyDown={(e) => e.key === "Enter" && handleVerifyAnswer()}
              />
              <p className="text-xs text-muted-foreground">Not case-sensitive.</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("username")} className="flex-1">
                Back
              </Button>
              <Button onClick={handleVerifyAnswer} disabled={loading} className="flex-1">
                {loading ? "Verifying..." : "Verify"}
              </Button>
            </div>
          </div>
        )}

        {step === "reset" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Set your new password:</p>
            <div className="space-y-2">
              <Label>New Password</Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                minLength={6}
              />
            </div>
            <div className="space-y-2">
              <Label>Confirm Password</Label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
              />
            </div>
            <Button onClick={handleResetPassword} disabled={loading} className="w-full">
              {loading ? "Resetting..." : "Reset Password"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
