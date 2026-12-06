import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/components/auth/LoginPage";

// Employees sign in here before granting access to their own Gmail inbox.
export const Route = createFileRoute("/worker-login")({
  ssr: false,
  component: LoginPage,
});