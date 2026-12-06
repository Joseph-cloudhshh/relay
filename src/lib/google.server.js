// Google OAuth (sign-in) + Gmail API access, replacing Base44's connector entirely.
// One consent screen does both jobs: signing the worker in AND granting the admin
// (via this worker's tokens) read/send access to their inbox.

const SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
].join(" ");

function redirectUri() {
  // Must match EXACTLY one of the "Authorized redirect URIs" on the OAuth client
  // in Google Cloud Console, e.g. https://yourapp.com/api/google-callback
  return process.env.GOOGLE_REDIRECT_URI;
}

export function buildAuthUrl(state) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES,
    access_type: "offline", // required to get a refresh_token
    prompt: "consent", // forces a refresh_token on every grant, not just the first
    include_granted_scopes: "true",
    state,
  }).toString();
  return url.toString();
}

export async function exchangeCode(code) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error(`Google token exchange failed: ${res.status} ${await res.text()}`);
  return res.json(); // { access_token, refresh_token?, expires_in, id_token, scope, token_type }
}

export async function refreshAccessToken(refreshToken) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new Error(`Google token refresh failed: ${res.status} ${await res.text()}`);
  return res.json(); // { access_token, expires_in, scope, token_type } — no new refresh_token
}

// Decodes the id_token payload. This is Google's own server talking directly to
// ours over TLS with our client secret, so signature verification is optional
// here (there's no untrusted hop in between); we still check `aud` matches us.
export function decodeIdToken(idToken) {
  const payload = JSON.parse(atob(idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  if (payload.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error("id_token audience mismatch");
  return payload; // { sub, email, email_verified, name, picture, ... }
}

// Returns a worker row's live access token, refreshing and persisting it first
// if it has expired. `worker` is a row from the `workers` table.
export async function getValidAccessToken(worker, { db }) {
  const expiresAt = worker.token_expiry ? new Date(worker.token_expiry).getTime() : 0;
  if (expiresAt > Date.now() + 60_000) return worker.access_token;
  const refreshed = await refreshAccessToken(worker.refresh_token);
  const token_expiry = new Date(Date.now() + refreshed.expires_in * 1000).toISOString();
  await db.update("workers", `?id=eq.${worker.id}`, { access_token: refreshed.access_token, token_expiry });
  return refreshed.access_token;
}

async function gmailFetch(accessToken, path, init) {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, ...(init?.headers || {}) },
  });
  if (!res.ok) throw new Error(`Gmail ${path} ${res.status}: ${await res.text().catch(() => "")}`);
  return res.json();
}

export const gmail = {
  profile: (accessToken) => gmailFetch(accessToken, "/profile"),
  listThreads: (accessToken, { q = "", maxResults = 25 } = {}) =>
    gmailFetch(accessToken, `/threads?maxResults=${maxResults}&q=${encodeURIComponent(q)}`),
  getThread: (accessToken, id) => gmailFetch(accessToken, `/threads/${id}?format=full`),
  getMessage: (accessToken, id) => gmailFetch(accessToken, `/messages/${id}?format=full`),

  // Sends a reply in an existing thread. `raw` headers follow RFC 2822; Gmail
  // wants the whole MIME message base64url-encoded in `raw`.
  async sendReply(accessToken, { to, subject, body, threadId, inReplyTo, references, fromEmail }) {
    const headers = [
      `To: ${to}`,
      `From: ${fromEmail}`,
      `Subject: ${subject.startsWith("Re:") ? subject : `Re: ${subject}`}`,
      inReplyTo ? `In-Reply-To: ${inReplyTo}` : null,
      references ? `References: ${references}` : null,
      "Content-Type: text/plain; charset=utf-8",
      "MIME-Version: 1.0",
    ].filter(Boolean);
    const raw = `${headers.join("\r\n")}\r\n\r\n${body}`;
    const encoded = btoa(unescape(encodeURIComponent(raw))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return gmailFetch(accessToken, "/messages/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw: encoded, threadId }),
    });
  },
};
