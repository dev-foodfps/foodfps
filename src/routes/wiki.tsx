import { createFileRoute } from "@tanstack/react-router";
import Wiki from "@/pages/Wiki";

export const Route = createFileRoute("/wiki")({
  component: Wiki,
});
