const KEY = "relay.owner";

// The owner's access code, kept in the browser after a successful sign-in.
export function getOwnerSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function ownerCode() {
  return getOwnerSession()?.password ?? "";
}

export function saveOwnerSession(username, password) {
  window.localStorage.setItem(KEY, JSON.stringify({ username, password }));
}

export function clearOwnerSession() {
  window.localStorage.removeItem(KEY);
}