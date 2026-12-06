import { createFileRoute } from "@tanstack/react-router";
import { verify, sessionCookie } from "@/lib/session.server";
import { exchangeCode, decodeIdToken } from "@/lib/google.server";
import { db } from "@/lib/supabase.server";

export const Route = createFileRoute("/api/google-callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const stateToken = url.searchParams.get("state");
        const error = url.searchParams.get("error");

        const state = stateToken ? await verify(stateToken) : null;
        const returnTo = state && typeof state.returnTo === "string" ? state.returnTo : "/";

        if (error || !code || !state || Date.now() - state.ts > 10 * 60 * 1000) {
          return Response.redirect(new URL(`/worker-login?error=google_failed&returnTo=${encodeURIComponent(returnTo)}`, url.origin), 302);
        }

        try {
          const tokens = await exchangeCode(code);
          const profile = decodeIdToken(tokens.id_token);
          const token_expiry = new Date(Date.now() + tokens.expires_in * 1000).toISOString();

          const worker = await db.upsert(
            "workers",
            {
              google_sub: profile.sub,
              email: profile.email,
              name: profile.name || profile.email,
              access_token: tokens.access_token,
              // Google only returns refresh_token on first consent (or when prompt=consent,
              // which we always pass) — keep the existing one if this call somehow lacks it.
              ...(tokens.refresh_token ? { refresh_token: tokens.refresh_token } : {}),
              token_expiry,
            },
            "google_sub",
          );

          const cookie = await sessionCookie({ id: worker.id, email: worker.email, name: worker.name });
          return new Response(null, {
            status: 302,
            headers: { Location: returnTo, "Set-Cookie": cookie },
          });
        } catch (err) {
          console.error("google-callback", err);
          return Response.redirect(new URL(`/worker-login?error=google_failed&returnTo=${encodeURIComponent(returnTo)}`, url.origin), 302);
        }
      },
    },
  },
});
