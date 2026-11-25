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
      const { data, error } = await supabase.functions.invoke("admin-password-reset", {
        body: { action: "lookup_question", username: username.trim() },
      });

      if (error || !data?.userId) {
        toast.error(data?.error || error?.message || "User not found or recovery is not set");
        setLoading(false);
        return;
      }

      setUserId(data.userId);
      setQuestion(data.question);
      setStep("question");
    } catch (err: unknown) {
      toast.error((err as Error)?.message || "Something went wrong");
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
      const { data, error } = await supabase.functions.invoke("admin-password-reset", {
        body: { action: "verify_answer", targetUserId: userId, answer: answer.trim() },
      });

      if (error || !data?.success) {
        toast.error(data?.error || error?.message || "Incorrect answer");
        setLoading(false);
        return;
      }

      setStep("reset");
    } catch (err: unknown) {
      toast.error((err as Error)?.message || "Verification failed");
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
      const { data, error } = await supabase.functions.invoke("admin-password-reset", {
        body: { newPassword, recoveryOverride: true, targetUserId: userId, answer: answer.trim() },
      });

      if (error || !data?.success) {
        throw new Error(data?.error || error?.message || "Failed to reset password");
      }
      toast.success("Password reset! You can now log in.");
      onOpenChange(false);
      resetState();
    } catch (err: unknown) {
      toast.error((err as Error)?.message || "Failed to reset password");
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
