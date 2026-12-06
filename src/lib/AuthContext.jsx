import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getCurrentWorker, logout as logoutFn } from "@/lib/server-fns";

/**
 * The signed-in worker, resolved once per page load from our own session
 * cookie (set by /api/google-callback) and cached in the router's QueryClient.
 * `useAuth()` reads it anywhere in the tree.
 */
export const authQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async () => {
    const { user } = await getCurrentWorker();
    return { user };
  },
  staleTime: Infinity,
  retry: false,
});

const AuthContext = createContext(null);

/**
 * Client-side session state. The server renders every page anonymously and the
 * query only runs in the browser after hydration, so the first client render
 * matches the server markup. Gate user-specific UI on `isLoadingAuth`.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data, error, isPending } = useQuery(authQuery);
  const logoutServerFn = useServerFn(logoutFn);

  const value = useMemo(
    () => ({
      user: data?.user ?? null,
      isAuthenticated: !!data?.user,
      isLoadingAuth: isPending,
      authError: error ? { type: "unknown", message: error.message ?? "Failed to load session" } : null,
      refresh: () => queryClient.fetchQuery({ ...authQuery, staleTime: 0 }),
      logout: async () => {
        queryClient.setQueryData(authQuery.queryKey, { user: null });
        await logoutServerFn();
        window.location.href = "/";
      },
      // Full-page sign-in: /worker-login with the current page as the way back.
      navigateToLogin: () => {
        window.location.href = `/worker-login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      },
    }),
    [data, error, isPending, queryClient, logoutServerFn],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
