import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { getOwnerSession, ownerCode } from "@/lib/ownerAuth";
import {
  ownerOverview,
  ownerSetLinkStatus,
  ownerSetMailboxStatus,
} from "@/lib/server-fns";
import { Button } from "@/components/ui/button";
import StatTiles from "@/components/dashboard/StatTiles";
import LinkGenerator from "@/components/dashboard/LinkGenerator";
import LinkList from "@/components/dashboard/LinkList";
import ConnectionLog from "@/components/dashboard/ConnectionLog";
import { shortDate } from "@/lib/invite";

export const Route = createFileRoute("/_authed/dashboard")({
  head: () => ({
    meta: [{ title: "Overview — Relay" }],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const owner = getOwnerSession();
  const overview = useServerFn(ownerOverview);
  const setLinkStatus = useServerFn(ownerSetLinkStatus);
  const setMailboxStatus = useServerFn(ownerSetMailboxStatus);
  const [links, setLinks] = useState([]);
  const [mailboxes, setMailboxes] = useState([]);
  const [loading, setLoading] = useState(true);
  const generatorRef = useRef(null);
  const inputRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await overview({ data: { code: ownerCode() } });
      setLinks(res.links);
      setMailboxes(res.mailboxes);
    } catch {
      toast.error("Could not load your dashboard");
    } finally {
      setLoading(false);
    }
  }, [overview]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const connected = mailboxes.filter((m) => m.status === "connected");
    const weekAgo = Date.now() - 7 * 86400000;
    const active = links.filter(
      (l) =>
        l.status === "active" && (!l.expires_at || new Date(l.expires_at).getTime() > Date.now()),
    );
    return {
      connected: connected.length,
      active: active.length,
      recent: connected.filter((m) => new Date(m.connected_at).getTime() > weekAgo).length,
    };
  }, [links, mailboxes]);

  const counts = useMemo(() => {
    const map = {};
    mailboxes
      .filter((m) => m.status === "connected")
      .forEach((m) => {
        map[m.link_id] = (map[m.link_id] ?? 0) + 1;
      });
    return map;
  }, [mailboxes]);

  const revoke = async (box) => {
    setMailboxes((prev) =>
      prev.map((m) => (m.id === box.id ? { ...m, status: "revoked", revoked_at: new Date().toISOString() } : m)),
    );
    try {
      await setMailboxStatus({ data: { code: ownerCode(), id: box.id, status: "revoked" } });
      toast.success("Mailbox revoked", {
        action: { label: "Undo", onClick: () => undo(box) },
      });
    } catch {
      toast.error("Could not revoke that mailbox");
      load();
    }
  };

  const undo = async (box) => {
    setMailboxes((prev) => prev.map((m) => (m.id === box.id ? { ...m, status: "connected" } : m)));
    try {
      await setMailboxStatus({ data: { code: ownerCode(), id: box.id, status: "connected" } });
      toast.success("Mailbox restored");
    } catch {
      toast.error("Could not restore that mailbox");
      load();
    }
  };

  const closeLink = async (link) => {
    setLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, status: "closed" } : l)));
    try {
      await setLinkStatus({ data: { code: ownerCode(), id: link.id, status: "closed" } });
      toast.success("Link closed");
    } catch {
      toast.error("Could not close that link");
      load();
    }
  };

  const focusGenerator = () => {
    generatorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => inputRef.current?.focus(), 350);
  };

  const recent = mailboxes.slice(0, 6);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-20 pt-8 sm:px-8 sm:pb-10">
      <header>
        <p className="label-mono">mailbox control</p>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="font-display text-[clamp(1.75rem,4vw,2.5rem)] font-extrabold leading-none tracking-[-0.035em] text-foreground">
            Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            {stats.connected} {stats.connected === 1 ? "inbox" : "inboxes"} connected to your account
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-stretch gap-2">
          <div className="flex overflow-hidden rounded-lg border border-border">
            <span className="bg-muted px-3 py-1.5 label-mono">today</span>
            <span className="px-3 py-1.5 font-mono text-[11px] text-muted-foreground">
              {shortDate(new Date().toISOString())}
            </span>
          </div>
          <div className="flex overflow-hidden rounded-lg border border-border">
            <span className="bg-muted px-3 py-1.5 label-mono">team</span>
            <span className="max-w-[220px] truncate px-3 py-1.5 font-mono text-[11px] text-muted-foreground">
              {owner?.username || "captain"}
            </span>
          </div>
        </div>
      </header>

      <div className="mt-6">
        <StatTiles stats={stats} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-5" ref={generatorRef}>
          <LinkGenerator onCreated={load} inputRef={inputRef} />
          <LinkList links={links} counts={counts} onClose={closeLink} loading={loading} />
        </div>
        <div className="space-y-5">
          <ConnectionLog mailboxes={recent} onRevoke={revoke} onUndo={undo} loading={loading} />
          <section className="status-card overflow-hidden">
            <p className="border-b border-border bg-muted/60 px-4 py-2 label-mono">summary</p>
            <dl className="divide-y divide-border">
              <div className="flex items-center justify-between px-4 py-2.5">
                <dt className="text-sm text-muted-foreground">Connected</dt>
                <dd className="font-mono text-[12px] text-foreground">{stats.connected}</dd>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <dt className="text-sm text-muted-foreground">Open links</dt>
                <dd className="font-mono text-[12px] text-foreground">{stats.active}</dd>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <dt className="text-sm text-muted-foreground">This week</dt>
                <dd className="font-mono text-[12px] text-foreground">{stats.recent}</dd>
              </div>
            </dl>
            <div className="border-t border-border px-4 py-3">
              <p className="label-mono">access</p>
              <p className="mt-1 text-[12.5px] leading-snug text-muted-foreground">
                Employees grant access themselves and can withdraw it at any time.
              </p>
            </div>
          </section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-[64px] z-20 border-t border-border bg-background/95 px-5 py-2.5 backdrop-blur sm:hidden">
        <Button onClick={focusGenerator} className="w-full gap-2 font-semibold">
          <Plus className="h-4 w-4" />
          New invite link
        </Button>
      </div>
    </div>
  );
}