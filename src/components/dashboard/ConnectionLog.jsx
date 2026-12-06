import { Link } from "@tanstack/react-router";
import { Inbox, Mail, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/invite";

export default function ConnectionLog({ mailboxes, onRevoke, onUndo, loading }) {
  return (
    <section className="status-card overflow-hidden">
      <p className="border-b border-border bg-muted/60 px-4 py-2 label-mono">recent connections</p>
      {loading ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">Loading…</p>
      ) : mailboxes.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <Mail className="mx-auto h-5 w-5 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">No inboxes connected yet</p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {mailboxes.map((box) => (
            <li key={box.id} className="flex items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-[12px] text-foreground">{box.employee_email}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {box.status === "connected" ? `connected ${timeAgo(box.connected_at)}` : `revoked ${timeAgo(box.revoked_at)}`}
                </p>
              </div>
              {box.status === "connected" ? (
                <>
                  <Button type="button" size="icon" variant="ghost" className="shrink-0" asChild>
                    <Link to="/inbox/$mailboxId" params={{ mailboxId: box.id }} title="View inbox">
                      <Inbox className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => onRevoke?.(box)}
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    title="Revoke"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => onUndo?.(box)}
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                  title="Restore"
                >
                  <Undo2 className="h-4 w-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
