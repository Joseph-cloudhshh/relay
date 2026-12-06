// Our own session, replacing Base44 auth entirely: a signed, httpOnly cookie —
// no session table, nothing to look up. The cookie holds { sub, email, name, iat },
// HMAC-signed with SESSION_SECRET (set it in Vercel's Environment Variables, or
// locally in .env — any long random string).
import { createMiddleware } from "@tanstack/react-start";
import { getRequest, setResponseStatus } from "@tanstack/react-start/server";

const COOKIE_NAME = "relay_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function b64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
function b64urlDecode(str) {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmacKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

// Signs arbitrary short-lived data for round-tripping through a URL (the OAuth
// `state` param) or a cookie. Returns "<base64url payload>.<base64url sig>".
export async function sign(payload) {
  const key = await hmacKey();
  const data = new TextEncoder().encode(JSON.stringify(payload));
  const sig = await crypto.subtle.sign("HMAC", key, data);
  return `${b64url(data)}.${b64url(sig)}`;
}

export async function verify(token) {
  if (!token || !token.includes(".")) return null;
  const [dataB64, sigB64] = token.split(".");
  const key = await hmacKey();
  const data = b64urlDecode(dataB64);
  const ok = await crypto.subtle.verify("HMAC", key, b64urlDecode(sigB64), data);
  if (!ok) return null;
  try {
    return JSON.parse(new TextDecoder().decode(data));
  } catch {
    return null;
  }
}

function readCookie(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

export async function getSessionUser(request = getRequest()) {
  const token = readCookie(request, COOKIE_NAME);
  if (!token) return null;
  const payload = await verify(token);
  if (!payload || !payload.sub) return null;
  return { id: payload.sub, email: payload.email, name: payload.name };
}

export async function sessionCookie(user) {
  const token = await sign({ sub: user.id, email: user.email, name: user.name, iat: Date.now() });
  const secure = process.env.NODE_ENV === "production" ? "Secure; " : "";
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; ${secure}SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}`;
}

export const clearSessionCookieHeader = `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

// Applied to every server function (src/start.js). Lets a handler call
// context.getSessionUser() lazily without reading cookies it doesn't need.
export const sessionMiddleware = createMiddleware({ type: "function" }).server(({ next, context }) => {
  let user;
  let loaded = false;
  return next({
    context: {
      getSessionUser: async () => {
        if (!loaded) {
          user = await getSessionUser();
          loaded = true;
        }
        return user;
      },
    },
  });
});

// For a server function that needs a signed-in worker: .middleware([requireUser]).
export const requireUser = createMiddleware({ type: "function" }).server(async ({ next, context }) => {
  const user = await context.getSessionUser();
  if (!user) {
    setResponseStatus(401);
    throw Object.assign(new Error("Unauthorized"), { status: 401, code: "UNAUTHORIZED" });
  }
  return next({ context: { user } });
});
