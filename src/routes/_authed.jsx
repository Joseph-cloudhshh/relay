import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import AppLayout from "@/components/app/AppLayout";
import { getOwnerSession } from "@/lib/ownerAuth";

export const Route = createFileRoute("/_authed")({
  ssr: false,
  beforeLoad: () => {
    if (!getOwnerSession()) throw redirect({ to: "/login" });
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}