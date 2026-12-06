import { Link } from "@tanstack/react-router";
import { Inbox, Mail, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shortDate } from "@/lib/invite";

export default function RosterTable({ mailboxes, onRevoke, onRestore, loading }) {
  if (loading) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Loading mailboxes…</p>;
  }

  if (mailboxes.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border px-4 py-14 text-center">
        <Mail className="mx-auto h-5 w-5 text-muted-foreground" />
        <p className="mt-3 text-sm font-medium text-foreground">No mailboxes match</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Share an invite link and connected inboxes will appear here.
        </p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {mailboxes.map((box) => (
        <li key={box.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted font-mono text-[12px] uppercase text-muted-foreground">
            {(box.employee_name || box.employee_email || "?").slice(0, 2)}
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate font-mono text-[12.5px] text-foreground">{box.employee_email}</p>
            <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
              {box.employee_name || "Unnamed"} · {box.link_label || "Direct"} ·{" "}
              {shortDate(box.connected_at)}
            </p>
          </div>

          <span
            className={
              "shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] " +
              (box.status === "connected" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground")
            }
          >
            {box.status}
          </span>

          {box.status === "connected" ? (
            <>
              <Button type="button" size="sm" variant="outline" className="shrink-0 gap-1" asChild>
                <Link to="/inbox/$mailboxId" params={{ mailboxId: box.id }}>
                  <Inbox className="h-4 w-4" />
                  View inbox
                </Link>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onRevoke?.(box)}
                className="shrink-0 gap-1 text-muted-foreground hover:text-destructive"
              >
                <X className="h-4 w-4" />
                Revoke
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onRestore?.(box)}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              Restore
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}