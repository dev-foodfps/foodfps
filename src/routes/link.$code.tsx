import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useNavigate } from "@/lib/router-compat";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const KEY = "Q7M2X9K4P8L5";

export const decryptDiscordUsername = (code: string): string => {
  let keyIndex = 0;
  let decrypted = "";

  for (const character of code.toUpperCase()) {
    const cipherVal = ALPHABET.indexOf(character);
    if (cipherVal === -1) {
      decrypted += character;
      continue;
    }

    const keyVal = ALPHABET.indexOf(KEY.charAt(keyIndex % KEY.length));
    decrypted += ALPHABET[(cipherVal - keyVal + ALPHABET.length) % ALPHABET.length];
    keyIndex += 1;
  }

  return decrypted.toLowerCase();
};

export const Route = createFileRoute("/link/$code")({
  component: LinkDiscordAccountPage,
});

type LinkState = "processing" | "success" | "error";

function LinkDiscordAccountPage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const attemptedCode = useRef<string | null>(null);
  const [state, setState] = useState<LinkState>("processing");
  const [discordUsername, setDiscordUsername] = useState("");
  const [foodfpsUsername, setFoodfpsUsername] = useState("");
  const [message, setMessage] = useState("Checking your FoodFPS sign-in...");

  useEffect(() => {
    if (loading) return;

    if (!user) {
      const returnPath = `/link/${encodeURIComponent(code)}`;
      navigate(`/auth?redirect=${encodeURIComponent(returnPath)}`, { replace: true });
      return;
    }

    if (attemptedCode.current === code) return;
    attemptedCode.current = code;

    let cancelled = false;
    const setResult = (nextState: LinkState, nextMessage: string) => {
      if (cancelled) return;
      setState(nextState);
      setMessage(nextMessage);
    };

    const completeLink = async () => {
      try {
        const decodedUsername = decryptDiscordUsername(code);
        if (!decodedUsername.trim()) {
          setResult("error", "This Discord link code is invalid. Run !link in Discord to generate a new one.");
          return;
        }
        setDiscordUsername(decodedUsername);

        let accountUsername = user.user_metadata?.["username"];
        if (typeof accountUsername !== "string" || !accountUsername.trim()) {
          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("username")
            .eq("user_id", user.id)
            .maybeSingle();

          if (profileError) throw profileError;
          accountUsername = profile?.username ?? null;
        }

        if (typeof accountUsername !== "string" || !accountUsername.trim()) {
          throw new Error("Your FoodFPS username could not be found. Sign out and sign in again, then retry.");
        }

        const { data: rewardResult, error: rewardError } = await (supabase as any).rpc("complete_discord_link", {
          _discord_username: decodedUsername,
          _foodfps_username: accountUsername.trim(),
        });
        if (rewardError) throw rewardError;
        if (!rewardResult?.success) throw new Error("Discord link could not be completed.");

        setFoodfpsUsername(accountUsername.trim());
        setResult(
          "success",
          `Your Discord account @${decodedUsername} is linked! You received the Discord skin, 15,000 coins, 15,000 gems, 15,000 gold, and the HELPER role. Helper rewards refresh every week.`,
        );
      } catch (error) {
        console.error("Discord account linking failed:", error);
        const errorMessage =
          error instanceof Error && error.message.startsWith("Your FoodFPS username")
            ? error.message
            : "We couldn't complete the account link. Please check that you ran !link in Discord and try again.";
        setResult("error", errorMessage);
      }
    };

    void completeLink();
    return () => {
      cancelled = true;
    };
  }, [code, loading, navigate, user]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <section
        className="w-full max-w-lg space-y-5 rounded-2xl border border-border bg-card p-7 text-center shadow-lg sm:p-9"
        aria-live="polite"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-2xl">
          {state === "success" ? "✓" : state === "error" ? "!" : "…"}
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-foreground">
            {state === "success"
              ? "Discord account linked"
              : state === "error"
                ? "Unable to link account"
                : "Linking your Discord account"}
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">{message}</p>
        </div>
        {state !== "processing" && (
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Return to FoodFPS
          </a>
        )}
      </section>
    </main>
  );
}
