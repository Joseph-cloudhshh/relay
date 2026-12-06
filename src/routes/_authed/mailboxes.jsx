import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { ownerCode } from "@/lib/ownerAuth";
import { ownerOverview, ownerSetMailboxStatus } from "@/lib/server-fns";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import RosterTable from "@/components/app/RosterTable";

export const Route = createFileRoute("/_authed/mailboxes")({
  head: () => ({
    meta: [{ title: "Mailboxes — Relay" }],
  }),
  component: MailboxesPage,
});

function MailboxesPage() {
  const overview = useServerFn(ownerOverview);
  const setMailboxStatus = useServerFn(ownerSetMailboxStatus);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("connected");

  const load = useCallback(async () => {
    try {
      const res = await overview({
        data: { code: ownerCode(), status, query: query.trim() },
      });
      setRows(res.mailboxes);
    } catch {
      toast.error("Could not load your mailboxes");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [query, status, overview]);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const setBoxStatus = async (box, next) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === box.id
          ? {
              ...r,
              status: next,
              revoked_at: next === "revoked" ? new Date().toISOString() : r.revoked_at,
            }
          : r,
      ),
    );
    try {
      await setMailboxStatus({ data: { code: ownerCode(), id: box.id, status: next } });
      toast.success(next === "revoked" ? "Mailbox revoked" : "Mailbox restored");
    } catch {
      toast.error("That change didn't save");
      load();
    }
  };

  const counts = useMemo(() => {
    const connected = rows.filter((r) => r.status === "connected").length;
    return { connected, shown: rows.length };
  }, [rows]);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-16 pt-8 sm:px-8">
      <header>
        <p className="label-mono">connected mailboxes</p>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="font-display text-[clamp(1.75rem,4vw,2.5rem)] font-extrabold leading-none tracking-[-0.035em] text-foreground">
            Mailboxes
          </h1>
          <p className="text-sm text-muted-foreground">
            {counts.shown} shown · {counts.connected} connected
          </p>
        </div>
      </header>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by email"
            className="pl-9 text-base sm:text-sm"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="connected">Connected</SelectItem>
            <SelectItem value="revoked">Revoked</SelectItem>
            <SelectItem value="all">All mailboxes</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <section className="status-card mt-4 px-5 py-2 sm:px-6">
        <RosterTable
          mailboxes={rows}
          loading={loading}
          onRevoke={(box) => setBoxStatus(box, "revoked")}
          onRestore={(box) => setBoxStatus(box, "connected")}
        />
      </section>
    </div>
  );
}