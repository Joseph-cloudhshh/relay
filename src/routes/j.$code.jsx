import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, ShieldAlert } from "lucide-react";
import { getInviteLink } from "@/lib/server-fns";
import ConnectInbox from "@/components/join/ConnectInbox";

export const Route = createFileRoute("/j/$code")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Connect your inbox — Relay" },
      { name: "description", content: "Approve the Google consent screen to connect your work inbox." },
    ],
  }),
  component: JoinPage,
});

const REASONS = {
  not_found: "This invite link does not exist. Check the address with whoever sent it.",
  closed: "This invite link has been closed.",
  expired: "This invite link has expired.",
};

function JoinPage() {
  const { code } = Route.useParams();
  const [invite, setInvite] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    getInviteLink({ data: { code } })
      .then((res) => {
        if (alive) setInvite(res);
      })
      .catch(() => {
        if (alive) setInvite({ state: "not_found" });
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [code]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(55%_45%_at_50%_0%,rgba(37,99,235,0.10),transparent_70%)]"
      />
      <header className="relative z-10 mx-auto flex h-16 w-full max-w-lg items-center px-5">
        <span className="font-display text-[22px] font-extrabold tracking-[-0.03em] text-foreground">
          Relay
        </span>
        <span className="label-mono ml-2.5">inbox link</span>
      </header>

      <main className="relative z-10 flex flex-1 items-start justify-center px-5 pb-16">
        <div className="w-full max-w-lg">
          <div className="status-card p-6 sm:p-8">
            {loading ? (
              <div className="flex items-center justify-center py-14">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : invite?.state === "active" ? (
              <>
                <p className="label-mono">{invite.label || "invitation"}</p>
                <h1 className="mt-1.5 font-display text-[clamp(1.4rem,4.2vw,1.75rem)] font-extrabold leading-tight tracking-[-0.03em] text-foreground">
                  Connect your work email
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {invite.ownerName || "Your manager"} asked you to link your Gmail inbox.
                </p>
                <div className="mt-5">
                  <ConnectInbox code={code} invite={invite} />
                </div>
              </>
            ) : (
              <div className="py-6 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted">
                  <ShieldAlert className="h-5 w-5 text-muted-foreground" />
                </span>
                <h1 className="mt-4 font-display text-xl font-bold tracking-[-0.02em] text-foreground">
                  This link is not open
                </h1>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  {REASONS[invite?.state] || REASONS.not_found}
                </p>
              </div>
            )}
          </div>

          <p className="mt-4 text-center text-[11.5px] leading-relaxed text-muted-foreground">
            Relay never sees your password. Access is granted through Google and can be withdrawn
            at any time.
          </p>
        </div>
      </main>
    </div>
  );
}