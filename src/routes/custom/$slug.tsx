import { createFileRoute } from "@tanstack/react-router";
import CustomGamemodePage from "@/pages/CustomGamemodePage";

export const Route = createFileRoute("/custom/$slug")({
  component: CustomGamemodePage,
});
