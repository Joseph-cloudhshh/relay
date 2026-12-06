import { createFileRoute } from "@tanstack/react-router";
import OwnerLoginPage from "@/components/owner/OwnerLoginPage";

export const Route = createFileRoute("/login")({
  ssr: false,
  head: () => ({ meta: [{ title: "Sign in — Relay" }] }),
  component: OwnerLoginPage,
});