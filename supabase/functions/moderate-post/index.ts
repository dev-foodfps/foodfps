import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { generateChatCompletion, type GeminiChatMessage } from "npm:@lovable.dev/ai-gateway";
import { moderationDecision, moderationImageUrl } from "../_shared/postModeration.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const authClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (claimsError || !claimsData?.claims?.sub) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const { post_id } = await req.json();
    if (typeof post_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(post_id)) {
      return new Response(JSON.stringify({ error: "Invalid post" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const userId = claimsData.claims.sub;
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: post, error: postError } = await admin.from("social_posts")
      .select("content,image_url,is_pending,is_approved").eq("id", post_id).eq("user_id", userId).maybeSingle();
    if (postError || !post) {
      return new Response(JSON.stringify({ error: "Post not available" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!post.is_pending || post.is_approved) {
      return new Response(JSON.stringify({ error: "Post already reviewed" }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const { content } = post;
    const image_url = moderationImageUrl(post.image_url);
    // A saved image that is not an embedded picture or a public https link is never sent to the model.
    if (post.image_url && !image_url) {
      return new Response(JSON.stringify({ decision: "pending", reason: null }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const messages: GeminiChatMessage[] = [
      {
        role: "system",
        content: `You are a content moderator for a food-themed FPS game's social media platform called "Food Media".
Your job is to check if posts are appropriate to be published.

Rules for approval:
- Posts about gaming, food, high scores, achievements, fun moments are APPROVED
- Posts with profanity, slurs, hate speech, bullying, harassment are DECLINED
- Posts with sexual content, violence (real-world), threats are DECLINED
- Posts with personal information (phone numbers, addresses, emails) are DECLINED
- Posts promoting illegal activities are DECLINED
- Posts with spam or advertising external links are DECLINED
- Mild trash talk or competitive banter is OK and APPROVED
- Posts in any language should be checked

You MUST reply in this EXACT format on a single line:
- If approved: "Approve"
- If declined: "Decline: <short reason, max 12 words>"

Examples:
Approve
Decline: Contains profanity
Decline: Personal phone number shared
Decline: Hateful language towards a group

Nothing else. No extra punctuation, no explanation beyond the short reason.`
      },
    ];

    // Build the user message
    let userContent: GeminiChatMessage["content"];
    if (image_url) {
      userContent = [
        { type: "text", text: `Here is the post text: "${content}"\n\nAnd here is the attached photo. Decide Approve or Decline (with short reason).` },
        { type: "image_url", image_url: { url: image_url } }
      ];
    } else {
      userContent = `Here is the post text: "${content}"${image_url ? "\n\n(An image was attached but cannot be analyzed)" : ""}\n\nDecide Approve or Decline (with short reason).`;
    }

    messages.push({ role: "user", content: userContent });

    const data = await generateChatCompletion({ model: "google/gemini-3-flash-preview", messages, max_tokens: 40 });
    const aiResponse = (data.choices?.[0]?.message?.content || "").trim();
    const { decision, reason } = moderationDecision(aiResponse);
    if (decision !== "pending") {
      const { error: saveError } = await admin.from("social_posts").update({
        is_approved: decision === "approve", is_pending: false,
        approved_at: decision === "approve" ? new Date().toISOString() : null,
      }).eq("id", post_id).eq("user_id", userId).eq("is_pending", true).eq("is_approved", false);
      if (saveError) throw saveError;
    }

    console.log(`AI moderation result: "${aiResponse}" -> ${decision}${reason ? ` (${reason})` : ""}`);

    return new Response(JSON.stringify({ decision, reason }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Moderation error:", e);
    return new Response(JSON.stringify({ error: "AI moderation unavailable", decision: "pending" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
