import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { ownerCode } from "@/lib/ownerAuth";
import { ownerListThreads, ownerGetThread, ownerSendReply } from "@/lib/server-fns";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authed/inbox/$mailboxId")({
  head: () => ({ meta: [{ title: "Inbox — Relay" }] }),
  component: InboxPage,
});

function InboxPage() {
  const { mailboxId } = Route.useParams();
  const listThreads = useServerFn(ownerListThreads);
  const getThread = useServerFn(ownerGetThread);
  const sendReply = useServerFn(ownerSendReply);

  const [threads, setThreads] = useState([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  const loadThreads = useCallback(async () => {
    setLoadingThreads(true);
    setLoadError("");
    try {
      const res = await listThreads({ data: { code: ownerCode(), mailboxId } });
      setThreads(res.threads);
    } catch {
      setLoadError("Could not load this inbox. The Gmail grant may need to be reconnected.");
    } finally {
      setLoadingThreads(false);
    }
  }, [listThreads, mailboxId]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  const openThread = async (threadId) => {
    setActiveId(threadId);
    setLoadingThread(true);
    setMessages(null);
    try {
      const res = await getThread({ data: { code: ownerCode(), mailboxId, threadId } });
      setMessages(res.messages);
    } catch {
      toast.error("Could not open that conversation");
    } finally {
      setLoadingThread(false);
    }
  };

  const send = async () => {
    if (!reply.trim() || !messages?.length) return;
    const last = messages[messages.length - 1];
    const fromAddr = (last.from.match(/<(.+)>/) || [, last.from])[1];
    setSending(true);
    try {
      await sendReply({
        data: {
          code: ownerCode(),
          mailboxId,
          threadId: activeId,
          to: fromAddr,
          subject: last.subject,
          body: reply,
          inReplyTo: last.messageIdHeader,
          references: last.messageIdHeader,
        },
      });
      setReply("");
      toast.success("Reply sent");
      await openThread(activeId);
    } catch {
      toast.error("Could not send that reply");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-16 pt-8 sm:px-8">
      <Link to="/mailboxes" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        Back to mailboxes
      </Link>
      <h1 className="mt-3 font-display text-[clamp(1.5rem,4vw,2rem)] font-extrabold tracking-[-0.03em] text-foreground">
        Inbox
      </h1>

      <div className="mt-6 grid gap-5 lg:grid-cols-[320px_1fr]">
        <section className="status-card overflow-hidden">
          <p className="border-b border-border bg-muted/60 px-4 py-2 label-mono">conversations</p>
          {loadingThreads ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : loadError ? (
            <p className="px-4 py-6 text-sm text-destructive">{loadError}</p>
          ) : threads.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <Mail className="mx-auto h-5 w-5 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">No messages yet</p>
            </div>
          ) : (
            <ul className="max-h-[70vh] divide-y divide-border overflow-y-auto">
              {threads.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => openThread(t.id)}
                    className={`w-full px-4 py-3 text-left hover:bg-muted/60 ${activeId === t.id ? "bg-muted/60" : ""}`}
                  >
                    <p className="truncate text-[12.5px] font-medium text-foreground">{t.from}</p>
                    <p className="mt-0.5 truncate text-[12px] text-muted-foreground">{t.subject || "(no subject)"}</p>
                    <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">{t.snippet}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="status-card flex min-h-[50vh] flex-col overflow-hidden">
          {!activeId ? (
            <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
              Select a conversation
            </div>
          ) : loadingThread ? (
            <div className="flex flex-1 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                {messages?.map((m) => (
                  <div key={m.id} className="rounded-lg border border-border px-4 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <p className="text-[12.5px] font-medium text-foreground">{m.from}</p>
                      <p className="text-[11px] text-muted-foreground">{m.date}</p>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">{m.body}</p>
                  </div>
                ))}
              </div>
              <div className="border-t border-border p-4">
                <Textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a reply…"
                  className="min-h-[90px]"
                />
                <div className="mt-2 flex justify-end">
                  <Button onClick={send} disabled={sending || !reply.trim()} className="gap-1.5">
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Send reply
                  </Button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
