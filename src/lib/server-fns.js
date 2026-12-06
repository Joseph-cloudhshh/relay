import { createServerFn } from "@tanstack/react-start";
import { setHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireUser, sign, clearSessionCookieHeader } from "@/lib/session.server";
import { db } from "@/lib/supabase.server";
import { buildAuthUrl, getValidAccessToken, gmail } from "@/lib/google.server";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeCode(length = 7) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

const codeSchema = z.string().trim().min(1).max(24);

// The owner ("Captain") is not a worker account: they sign in with a single
// shared password, kept as a Vercel environment variable (set it in Project →
// Settings → Environment Variables, or `vercel env add OWNER_PASSWORD`), never
// in source. The same password guards every owner-only call below.
function assertOwner(code) {
  if (!process.env.OWNER_PASSWORD || code !== process.env.OWNER_PASSWORD) {
    const error = new Error("Not authorized");
    error.status = 401;
    throw error;
  }
}

async function findLink(code) {
  return db.first("invite_links", `?code=eq.${encodeURIComponent(code)}&select=*`);
}

function linkState(link) {
  if (!link) return "not_found";
  if (link.status !== "active") return "closed";
  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) return "expired";
  return "active";
}

export const ownerLogin = createServerFn({ method: "POST" })
  .validator(z.object({ username: z.string().trim().max(80), password: z.string().max(120) }))
  .handler(({ data }) => {
    const ok = !!process.env.OWNER_PASSWORD && data.password === process.env.OWNER_PASSWORD;
    return { ok, name: "Captain" };
  });

// One call for the dashboard and the mailbox roster.
export const ownerOverview = createServerFn({ method: "GET" })
  .validator(z.object({ code: z.string().max(120), status: z.string().max(20).optional(), query: z.string().max(120).optional() }))
  .handler(async ({ data }) => {
    assertOwner(data.code);

    let mailboxQuery = "?select=*&order=connected_at.desc.nullslast&limit=100";
    if (data.status && data.status !== "all") mailboxQuery += `&status=eq.${data.status}`;
    if (data.query) mailboxQuery += `&employee_email=ilike.*${encodeURIComponent(data.query.toLowerCase())}*`;

    const [links, mailboxes] = await Promise.all([
      db.list("invite_links", "?select=*&order=created_at.desc&limit=50"),
      db.list("mailboxes", mailboxQuery),
    ]);
    return { links: links ?? [], mailboxes: mailboxes ?? [] };
  });

export const ownerCreateLink = createServerFn({ method: "POST" })
  .validator(z.object({ code: z.string().max(120), label: z.string().trim().min(1).max(80), expiresInDays: z.number().int().min(1).max(90) }))
  .handler(async ({ data }) => {
    assertOwner(data.code);
    const created = await db.insert("invite_links", {
      code: makeCode(),
      label: data.label,
      owner_name: "Captain",
      expires_at: new Date(Date.now() + data.expiresInDays * 86400000).toISOString(),
      status: "active",
    });
    return { id: created.id, code: created.code };
  });

export const ownerSetLinkStatus = createServerFn({ method: "POST" })
  .validator(z.object({ code: z.string().max(120), id: z.string(), status: z.enum(["active", "closed"]) }))
  .handler(async ({ data }) => {
    assertOwner(data.code);
    await db.update("invite_links", `?id=eq.${data.id}`, { status: data.status });
    return { ok: true };
  });

export const ownerSetMailboxStatus = createServerFn({ method: "POST" })
  .validator(z.object({ code: z.string().max(120), id: z.string(), status: z.enum(["connected", "revoked"]) }))
  .handler(async ({ data }) => {
    assertOwner(data.code);
    const patch = { status: data.status };
    if (data.status === "revoked") patch.revoked_at = new Date().toISOString();
    await db.update("mailboxes", `?id=eq.${data.id}`, patch);
    return { ok: true };
  });

export const getInviteLink = createServerFn({ method: "GET" })
  .validator(z.object({ code: codeSchema }))
  .handler(async ({ data }) => {
    const link = await findLink(data.code);
    const state = linkState(link);
    return {
      state,
      label: link?.label ?? "",
      ownerName: link?.owner_name ?? "",
      expiresAt: link?.expires_at ?? null,
    };
  });

// --- Worker-side auth: a signed cookie set by /api/google-callback, nothing else ---

export const startGoogleAuth = createServerFn({ method: "GET" })
  .validator(z.object({ returnTo: z.string().max(500) }))
  .handler(async ({ data }) => {
    const state = await sign({ returnTo: data.returnTo, ts: Date.now() });
    return { url: buildAuthUrl(state) };
  });

export const getCurrentWorker = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  return { user: await context.getSessionUser() };
});

export const logout = createServerFn({ method: "POST" }).handler(() => {
  setHeader("Set-Cookie", clearSessionCookieHeader);
  return { ok: true };
});

export const getMyInbox = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const worker = await db.first("workers", `?id=eq.${context.user.id}&select=*`);
    return { ready: true, connected: !!worker?.refresh_token, email: worker?.email ?? null };
  });

export const claimInvite = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ code: codeSchema }))
  .handler(async ({ data, context }) => {
    const link = await findLink(data.code);
    const state = linkState(link);
    if (state !== "active") return { ok: false, reason: state };

    const worker = await db.first("workers", `?id=eq.${context.user.id}&select=*`);
    if (!worker?.refresh_token) return { ok: false, reason: "no_inbox" };

    const existing = await db.first("mailboxes", `?link_id=eq.${link.id}&worker_id=eq.${worker.id}&select=id`);
    const record = {
      link_id: link.id,
      link_code: link.code,
      link_label: link.label,
      worker_id: worker.id,
      employee_name: worker.name || worker.email,
      employee_email: worker.email,
      status: "connected",
      connected_at: new Date().toISOString(),
    };
    if (existing) await db.update("mailboxes", `?id=eq.${existing.id}`, record);
    else await db.insert("mailboxes", record);

    return { ok: true, email: worker.email, ownerName: link.owner_name, label: link.label };
  });

// Called after the employee revokes the Google grant in the browser, or chooses
// to disconnect from the join page.
export const markMyInboxesRevoked = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    await db.update("mailboxes", `?worker_id=eq.${context.user.id}&status=eq.connected`, {
      status: "revoked",
      revoked_at: new Date().toISOString(),
    });
    return { ok: true };
  });

// --- Admin inbox access: owner reads/replies through a connected worker's Gmail ---

async function ownerLoadWorker(mailboxId) {
  const mailbox = await db.first("mailboxes", `?id=eq.${mailboxId}&select=*`);
  if (!mailbox || mailbox.status !== "connected") return null;
  const worker = await db.first("workers", `?id=eq.${mailbox.worker_id}&select=*`);
  return worker?.refresh_token ? worker : null;
}

export const ownerListThreads = createServerFn({ method: "GET" })
  .validator(z.object({ code: z.string().max(120), mailboxId: z.string(), q: z.string().max(200).optional() }))
  .handler(async ({ data }) => {
    assertOwner(data.code);
    const worker = await ownerLoadWorker(data.mailboxId);
    if (!worker) throw Object.assign(new Error("Mailbox not connected"), { status: 409 });
    const accessToken = await getValidAccessToken(worker, { db });
    const list = await gmail.listThreads(accessToken, { q: data.q || "in:inbox" });
    const threads = await Promise.all((list.threads ?? []).slice(0, 25).map((t) => gmail.getThread(accessToken, t.id)));
    return {
      threads: threads.map((t) => {
        const last = t.messages[t.messages.length - 1];
        const header = (name) => last.payload.headers.find((h) => h.name.toLowerCase() === name)?.value ?? "";
        return {
          id: t.id,
          snippet: t.snippet,
          subject: header("subject"),
          from: header("from"),
          date: header("date"),
          messageCount: t.messages.length,
        };
      }),
    };
  });

export const ownerGetThread = createServerFn({ method: "GET" })
  .validator(z.object({ code: z.string().max(120), mailboxId: z.string(), threadId: z.string() }))
  .handler(async ({ data }) => {
    assertOwner(data.code);
    const worker = await ownerLoadWorker(data.mailboxId);
    if (!worker) throw Object.assign(new Error("Mailbox not connected"), { status: 409 });
    const accessToken = await getValidAccessToken(worker, { db });
    const thread = await gmail.getThread(accessToken, data.threadId);

    const decodeBody = (payload) => {
      const part = payload.parts?.find((p) => p.mimeType === "text/plain") ?? payload;
      const data64 = part.body?.data;
      if (!data64) return "";
      return decodeURIComponent(escape(atob(data64.replace(/-/g, "+").replace(/_/g, "/"))));
    };
    const header = (headers, name) => headers.find((h) => h.name.toLowerCase() === name)?.value ?? "";

    return {
      messages: thread.messages.map((m) => ({
        id: m.id,
        from: header(m.payload.headers, "from"),
        to: header(m.payload.headers, "to"),
        subject: header(m.payload.headers, "subject"),
        date: header(m.payload.headers, "date"),
        messageIdHeader: header(m.payload.headers, "message-id"),
        body: decodeBody(m.payload),
      })),
    };
  });

export const ownerSendReply = createServerFn({ method: "POST" })
  .validator(
    z.object({
      code: z.string().max(120),
      mailboxId: z.string(),
      threadId: z.string(),
      to: z.string().email(),
      subject: z.string().max(300),
      body: z.string().min(1).max(20000),
      inReplyTo: z.string().max(300).optional(),
      references: z.string().max(2000).optional(),
    }),
  )
  .handler(async ({ data }) => {
    assertOwner(data.code);
    const worker = await ownerLoadWorker(data.mailboxId);
    if (!worker) throw Object.assign(new Error("Mailbox not connected"), { status: 409 });
    const accessToken = await getValidAccessToken(worker, { db });
    await gmail.sendReply(accessToken, { ...data, fromEmail: worker.email });
    return { ok: true };
  });
