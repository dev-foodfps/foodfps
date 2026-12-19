import { createFileRoute } from "@tanstack/react-router";
import AdminPasswordReset from "@/pages/AdminPasswordReset";

export const Route = createFileRoute("/adminpasswordreset")({
  component: AdminPasswordReset,
});
