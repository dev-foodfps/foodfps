import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Shield } from "lucide-react";

const RECOVERY_QUESTIONS = [
  "What is your favorite color?",
  "What is your pet's name?",
  "What city were you born in?",
  "What is your favorite food?",
  "What is your best friend's name?",
  "What is your favorite game?",
  "What is your favorite animal?",
  "What is your mother's maiden name?",
];

interface RecoveryQuestionModalProps {
  userId: string;
  username: string;
}

export const RecoveryQuestionModal = ({ userId, username }: RecoveryQuestionModalProps) => {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [saving, setSaving] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const check = async () => {
      const { data } = await supabase
        .from("recovery_questions")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();
      if (!data) {
        setOpen(true);
      }
      setChecked(true);
    };
    check();
  }, [userId]);

  const handleSave = async () => {
    if (!question || !answer.trim()) {
      toast.error("Please select a question and provide an answer.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("recovery_questions").insert({
      user_id: userId,
      question,
      answer: answer.trim().toLowerCase(),
    });
    setSaving(false);
    if (error) {
      toast.error("Failed to save recovery question.");
      console.error(error);
      return;
    }
    toast.success("Recovery question saved!");
    setOpen(false);
  };

  if (!checked) return null;

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Set Up Account Recovery
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Choose a security question and answer so you can recover your account if you forget your password.
        </p>
        <div className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label>Security Question</Label>
            <Select value={question} onValueChange={setQuestion}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a question..." />
              </SelectTrigger>
              <SelectContent>
                {RECOVERY_QUESTIONS.map((q) => (
                  <SelectItem key={q} value={q}>{q}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Your Answer</Label>
            <Input
              placeholder="Type your answer..."
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              maxLength={100}
            />
            <p className="text-xs text-muted-foreground">Not case-sensitive.</p>
          </div>
          <Button onClick={handleSave} disabled={saving || !question || !answer.trim()} className="w-full">
            {saving ? "Saving..." : "Save Recovery Question"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
