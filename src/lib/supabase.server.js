// A minimal Supabase REST client — no @supabase/supabase-js dependency, since
// server functions only ever need simple filtered reads/writes against three
// tables. Uses the service-role key, so every call here already bypasses RLS;
// callers (server-fns.js) are responsible for checking who is allowed to ask.

function base() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set");
  return { url: url.replace(/\/+$/, ""), key };
}

async function request(table, { method = "GET", query = "", body, prefer } = {}) {
  const { url, key } = base();
  const res = await fetch(`${url}/rest/v1/${table}${query}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase ${table} ${method} ${res.status}: ${text}`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export const db = {
  // select: a PostgREST query string, e.g. "?code=eq.ABC123&select=*"
  list: (table, qs) => request(table, { query: qs }),
  async first(table, qs) {
    const rows = await request(table, { query: qs });
    return rows?.[0] ?? null;
  },
  insert: (table, row) => request(table, { method: "POST", body: row, prefer: "return=representation" }).then((r) => r[0]),
  update: (table, qs, patch) =>
    request(table, { method: "PATCH", query: qs, body: patch, prefer: "return=representation" }),
  // upsert on a unique column, e.g. onConflict="google_sub"
  upsert: (table, row, onConflict) =>
    request(table, {
      method: "POST",
      query: `?on_conflict=${onConflict}`,
      body: row,
      prefer: "resolution=merge-duplicates,return=representation",
    }).then((r) => r[0]),
};
