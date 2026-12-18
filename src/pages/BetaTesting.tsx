import { useState, useEffect } from "react";
import { useNavigate } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FlaskConical, Send, Shield, ArrowLeft, Lock, CheckCircle, Clock, AlertTriangle, Eye, Bug } from "lucide-react";
import { toast } from "sonner";

interface BetaTask {
  id: string;
  title: string;
  description: string;
  status: string;
  feedback: string | null;
  created_at: string;
  completed_at: string | null;
}

interface BetaUpdate {
  id: string;
  name: string;
  description: string;
  summary: string | null;
  is_released: boolean;
  is_beta: boolean;
  created_at: string;
  released_at: string | null;
}

const BetaTesting = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [username, setUsername] = useState("");
  const [tasks, setTasks] = useState<BetaTask[]>([]);
  const [betaUpdates, setBetaUpdates] = useState<BetaUpdate[]>([]);
  const [betaPreviewUrl, setBetaPreviewUrl] = useState<string | null>(null);
  const [requestTitle, setRequestTitle] = useState("");
  const [requestDescription, setRequestDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    checkAccess();
  }, [user, loading]);

  const checkAccess = async () => {
    if (!user) return;

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const { data: betaTester } = await supabase
      .from("beta_testers")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    const userRoles = (roles || []).map(r => r.role);
    const hasAccess = betaTester || userRoles.includes("moderator") || userRoles.includes("admin") || userRoles.includes("owner");

    if (!hasAccess) {
      setAuthorized(false);
      return;
    }

    setAuthorized(true);

    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("user_id", user.id)
      .single();
    if (profile) setUsername(profile.username);

    loadTasks();
    loadBetaUpdates();
    loadBetaPreviewUrl();
  };

  const loadBetaPreviewUrl = async () => {
    const { data } = await supabase
      .from("game_settings")
      .select("*")
      .limit(1)
      .single();
    if (data) setBetaPreviewUrl((data as any).beta_preview_url || null);
  };

  const loadTasks = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("beta_tasks")
      .select("*")
      .eq("tester_user_id", user.id)
      .order("created_at", { ascending: false });
    setTasks((data || []) as BetaTask[]);
  };

  const loadBetaUpdates = async () => {
    const { data } = await supabase
      .from("game_updates")
      .select("*")
      .or("is_beta.eq.true,is_released.eq.false")
      .order("created_at", { ascending: false });
    setBetaUpdates((data || []) as BetaUpdate[]);
  };

  const submitFeedback = async (taskId: string, feedback: string) => {
    if (!feedback.trim()) { toast.error("Enter feedback"); return; }
    const { error } = await supabase
      .from("beta_tasks")
      .update({
        feedback,
        status: "completed",
        completed_at: new Date().toISOString(),
      })
      .eq("id", taskId);
    if (error) { toast.error("Failed to submit feedback"); return; }
    toast.success("Feedback submitted!");
    loadTasks();
  };

  const submitRequest = async () => {
    if (!requestTitle.trim() || !requestDescription.trim()) {
      toast.error("Fill in both title and description");
      return;
    }
    if (!user) return;

    setSubmitting(true);

    const { data: owners } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "owner");

    if (!owners || owners.length === 0) {
      toast.error("No owners found to send request to");
      setSubmitting(false);
      return;
    }

    const errors: string[] = [];
    for (const owner of owners) {
      const { error } = await supabase.from("messages").insert({
        from_user_id: user.id,
        from_username: username,
        to_user_id: owner.user_id,
        to_username: "Owner",
        subject: `[Beta Request] ${requestTitle.trim()}`,
        content: requestDescription.trim(),
        is_feedback: true,
      });
      if (error) errors.push(error.message);
    }

    if (errors.length > 0) {
      toast.error("Some requests failed to send");
    } else {
      toast.success("Feature request sent to owners!");
      setRequestTitle("");
      setRequestDescription("");
    }
    setSubmitting(false);
  };

  if (loading || authorized === null) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-foreground animate-pulse">Loading...</div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center bg-card border-border">
          <Lock className="w-16 h-16 text-destructive mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-foreground mb-2">Access Denied</h1>
          <p className="text-muted-foreground mb-6">
            You need to be a Beta Tester or higher to access this area. Contact an admin or moderator to request beta tester access.
          </p>
          <Button variant="secondary" onClick={() => navigate("/")}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Game
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FlaskConical className="w-6 h-6 text-primary" />
            <div>
              <h1 className="text-lg font-bold text-foreground">Beta Testing Hub</h1>
              <p className="text-xs text-muted-foreground">Preview, test, and provide feedback</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs bg-primary/20 text-primary px-2 py-1 rounded-full font-medium">
              <Shield className="w-3 h-3 inline mr-1" />{username}
            </span>
            <Button variant="secondary" size="sm" onClick={() => navigate("/")}>
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        <Tabs defaultValue="preview" className="space-y-4">
          <TabsList>
            <TabsTrigger value="preview">
              <Eye className="w-3 h-3 mr-1" /> Beta Updates
            </TabsTrigger>
            <TabsTrigger value="tasks">
              <CheckCircle className="w-3 h-3 mr-1" /> My Tasks
            </TabsTrigger>
            <TabsTrigger value="request">
              <Send className="w-3 h-3 mr-1" /> Request Feature
            </TabsTrigger>
          </TabsList>

          {/* Beta Updates / Preview tab */}
          <TabsContent value="preview">
            <div className="space-y-4">
              {/* Embedded game preview */}
              {betaPreviewUrl ? (
                <Card className="bg-card border-border overflow-hidden">
                  <div className="flex items-center justify-between p-3 border-b border-border">
                    <div className="flex items-center gap-2">
                      <FlaskConical className="w-4 h-4 text-primary" />
                      <span className="text-sm font-bold text-foreground">Live Game Preview</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-amber-500/20 text-amber-400">LATEST BUILD</span>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => window.open(betaPreviewUrl, "_blank")}>
                      <Eye className="w-3 h-3 mr-1" /> Open Fullscreen
                    </Button>
                  </div>
                  <iframe
                    src={betaPreviewUrl}
                    className="w-full border-0"
                    style={{ height: "70vh" }}
                    title="Beta Game Preview"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                  />
                </Card>
              ) : (
                <Card className="p-8 text-center bg-card border-border">
                  <FlaskConical className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                  <h3 className="text-foreground font-medium mb-1">No preview configured</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    An owner needs to set a beta preview URL in the Owner Panel → Mode Settings to enable the live preview.
                  </p>
                  <Button variant="secondary" onClick={() => navigate("/")}>
                    <ArrowLeft className="w-4 h-4 mr-2" /> Go to Game
                  </Button>
                </Card>
              )}

              {/* Upcoming / beta changes */}
              <div>
                <h3 className="text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                  <Bug className="w-4 h-4 text-primary" /> Upcoming Changes
                </h3>
                {betaUpdates.length === 0 ? (
                  <Card className="p-6 text-center bg-card border-border">
                    <p className="text-sm text-muted-foreground">No beta updates listed right now. New changes will appear here.</p>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {betaUpdates.map(update => (
                      <Card key={update.id} className="p-3 bg-card border-border">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="text-sm font-bold text-foreground">{update.name}</h4>
                          {update.is_beta && !update.is_released && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-amber-500/20 text-amber-400">BETA</span>
                          )}
                          {!update.is_beta && !update.is_released && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-blue-500/20 text-blue-400">UNRELEASED</span>
                          )}
                          {update.is_released && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-green-500/20 text-green-400">RELEASED</span>
                          )}
                        </div>
                        {update.summary && <p className="text-xs text-muted-foreground italic">{update.summary}</p>}
                        <p className="text-xs text-foreground/80 whitespace-pre-wrap mt-1">{update.description}</p>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          {new Date(update.created_at).toLocaleDateString()}
                        </p>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground pt-2">
                <AlertTriangle className="w-3 h-3" />
                Features may be unstable — your feedback helps!
              </div>
            </div>
          </TabsContent>

          {/* Tasks tab */}
          <TabsContent value="tasks">
            <div className="space-y-3">
              {tasks.length === 0 && (
                <Card className="p-8 text-center bg-card border-border">
                  <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                  <h3 className="text-foreground font-medium mb-1">No tasks assigned</h3>
                  <p className="text-sm text-muted-foreground">Check back later for new beta testing tasks.</p>
                </Card>
              )}
              {tasks.map(task => (
                <TaskCard key={task.id} task={task} onSubmitFeedback={submitFeedback} />
              ))}
            </div>
          </TabsContent>

          {/* Request tab */}
          <TabsContent value="request">
            <Card className="p-6 bg-card border-border space-y-4">
              <h3 className="text-foreground font-bold flex items-center gap-2">
                <Send className="w-4 h-4 text-primary" /> Request a Feature or Change
              </h3>
              <p className="text-sm text-muted-foreground">
                Submit a request that will be sent directly to the game owners for review.
              </p>
              <Input
                placeholder="Request title..."
                value={requestTitle}
                onChange={e => setRequestTitle(e.target.value)}
                maxLength={100}
              />
              <textarea
                placeholder="Describe what you'd like to see changed, added, or fixed..."
                value={requestDescription}
                onChange={e => setRequestDescription(e.target.value)}
                maxLength={1000}
                rows={5}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary resize-none"
              />
              <Button variant="gaming" onClick={submitRequest} disabled={submitting} className="w-full">
                <Send className="w-4 h-4 mr-2" /> {submitting ? "Sending..." : "Send Request to Owners"}
              </Button>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

const TaskCard = ({ task, onSubmitFeedback }: { task: BetaTask; onSubmitFeedback: (id: string, feedback: string) => void }) => {
  const [feedback, setFeedback] = useState(task.feedback || "");
  const isCompleted = task.status === "completed";

  return (
    <Card className={`p-4 bg-card border-border ${isCompleted ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="text-sm font-bold text-foreground">{task.title}</h4>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
              isCompleted ? "bg-green-500/20 text-green-400" : "bg-amber-500/20 text-amber-400"
            }`}>
              {isCompleted ? "DONE" : "PENDING"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mb-3">{task.description}</p>

          {!isCompleted && (
            <div className="space-y-2">
              <textarea
                placeholder="Write your feedback/findings here..."
                value={feedback}
                onChange={e => setFeedback(e.target.value)}
                maxLength={500}
                rows={3}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary resize-none"
              />
              <Button
                size="sm"
                variant="gaming"
                onClick={() => onSubmitFeedback(task.id, feedback)}
                disabled={!feedback.trim()}
              >
                <CheckCircle className="w-3 h-3 mr-1" /> Submit Feedback
              </Button>
            </div>
          )}

          {isCompleted && task.feedback && (
            <div className="bg-secondary/30 rounded-lg p-2 mt-2">
              <span className="text-[10px] text-muted-foreground font-medium">Your feedback:</span>
              <p className="text-xs text-foreground mt-0.5">{task.feedback}</p>
            </div>
          )}
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground mt-2">
        Assigned: {new Date(task.created_at).toLocaleDateString()}
        {task.completed_at && ` · Completed: ${new Date(task.completed_at).toLocaleDateString()}`}
      </p>
    </Card>
  );
};

export default BetaTesting;