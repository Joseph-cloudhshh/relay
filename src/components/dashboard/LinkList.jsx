import { Link2, X } from "lucide-react";
import CopyLinkButton from "@/components/app/CopyLinkButton";
import { Button } from "@/components/ui/button";
import { daysLeft, shortDate } from "@/lib/invite";

function stateOf(link) {
  if (link.status !== "active") return "closed";
  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) return "expired";
  return "active";
}

const PILL = {
  active: "bg-success/10 text-success",
  closed: "bg-muted text-muted-foreground",
  expired: "bg-muted text-muted-foreground",
};

export default function LinkList({ links, counts, onClose, loading }) {
  return (
    <section className="status-card p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <p className="label-mono">your links</p>
        <span className="font-mono text-[11px] text-muted-foreground">{links.length} total</span>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading links…</p>
      ) : links.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-border px-4 py-10 text-center">
          <Link2 className="mx-auto h-5 w-5 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium text-foreground">No links yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate your first link above and send it to your team.
          </p>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {links.map((link) => {
            const state = stateOf(link);
            const remaining = daysLeft(link.expires_at);
            return (
              <li key={link.id} className="flex flex-wrap items-center gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-foreground">{link.label}</p>
                    <span
                      className={
                        "shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] " +
                        PILL[state]
                      }
                    >
                      {state}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[11.5px] text-muted-foreground">
                    /j/{link.code} · {counts?.[link.id] ?? 0} connected ·{" "}
                    {state === "active" ? `${remaining}d left` : `expired ${shortDate(link.expires_at)}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {state === "active" ? <CopyLinkButton code={link.code} label="" /> : null}
                  {state === "active" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => onClose?.(link)}
                      className="gap-1.5 text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-4 w-4" />
                      <span className="hidden sm:inline">Close</span>
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}