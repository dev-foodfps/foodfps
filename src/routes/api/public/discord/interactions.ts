import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/discord/interactions")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleDiscordInteraction } = await import("@/lib/discordInteractions.server");
        return handleDiscordInteraction(request);
      },
    },
  },
});