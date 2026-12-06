import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, LogIn } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { useAuth } from "@/lib/AuthContext";
import { claimInvite as claimInviteFn, markMyInboxesRevoked as markMyInboxesRevokedFn } from "@/lib/server-fns";
import { Button } from "@/components/ui/button";

// Signing in with Google IS connecting Gmail: the one consent screen grants
// both at once (see lib/google.server.js), so there is no separate "connect"
// step here anymore — just sign in, then claim the invite for the signed-in inbox.
export default function ConnectInbox({ code, invite }) {
  const { user, isLoadingAuth } = useAuth();
  const claimInvite = useServerFn(claimInviteFn);
  const markMyInboxesRevoked = useServerFn(markMyInboxesRevokedFn);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [error, setError] = useState("");

  const goSignIn = () => {
    const back = encodeURIComponent(window.location.pathname);
    window.location.href = `/worker-login?returnTo=${back}`;
  };

  const claim = useCallback(async () => {
    try {
      const res = await claimInvite({ data: { code } });
      if (res.ok) {
        setDone(res);
        setError("");
        return;
      }
      setError(
        res.reason === "no_inbox"
          ? "We couldn't read your Gmail grant. Try signing in again."
          : res.reason === "expired"
          ? "This link has expired. Ask your manager for a new one."
          : "This link is no longer active.",
      );
    } catch {
      setError("We could not save the connection. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [code, claimInvite]);

  useEffect(() => {
    if (isLoadingAuth) return;
    if (!user) {
      setLoading(false);
      return;
    }
    claim();
  }, [isLoadingAuth, user, claim]);

  const disconnect = async () => {
    setBusy(true);
    try {
      await markMyInboxesRevoked();
      setDone(null);
      toast.success("Inbox disconnected");
    } catch {
      setError("We could not disconnect that inbox.");
    } finally {
      setBusy(false);
    }
  };

  if (isLoadingAuth || loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return (
      <div>
        <Button onClick={goSignIn} size="lg" className="w-full gap-2 font-semibold">
          <LogIn className="h-4 w-4" />
          Connect my Gmail
        </Button>
        <p className="mt-3 text-center text-[12px] leading-snug text-muted-foreground">
          Sign in with the work Google account you want connected.
        </p>
      </div>
    );
  }

  if (done) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15">
          <Check className="h-6 w-6 text-success" />
        </span>
        <p className="mt-3 font-display text-lg font-bold tracking-[-0.02em] text-foreground">You're all set</p>
        <p className="mt-1 break-all font-mono text-[12.5px] text-muted-foreground">{done.email}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
          {done.ownerName || invite?.ownerName || "Your manager"} can see it on their dashboard. You can close this
          page.
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={disconnect}
          disabled={busy}
          className="mt-3 text-muted-foreground hover:text-destructive"
        >
          Disconnect
        </Button>
      </div>
    );
  }

  return (
    <p className="rounded-lg bg-muted/70 px-3 py-3 text-center text-[13px] leading-relaxed text-destructive">
      {error || "Something went wrong. Please try again."}
    </p>
  );
}
