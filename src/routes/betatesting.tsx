import { createFileRoute } from "@tanstack/react-router";
import BetaTesting from "@/pages/BetaTesting";

export const Route = createFileRoute("/betatesting")({
  component: BetaTesting,
});
