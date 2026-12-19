import { createFileRoute } from "@tanstack/react-router";
import EncoderEdu from "@/pages/EncoderEdu";

export const Route = createFileRoute("/encoder.edu")({
  component: EncoderEdu,
});
