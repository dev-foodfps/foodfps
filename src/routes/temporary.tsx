import { createFileRoute } from "@tanstack/react-router";
import TemporaryPlay from "@/pages/TemporaryPlay";

export const Route = createFileRoute("/temporary")({
  component: TemporaryPlay,
});
