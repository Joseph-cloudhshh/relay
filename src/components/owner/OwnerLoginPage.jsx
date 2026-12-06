import { Lock, LogIn, User } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, SubmitButton } from "@/components/auth/parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ownerLogin } from "@/lib/server-fns";
import { saveOwnerSession } from "@/lib/ownerAuth";

// The owner ("Captain") dashboard login — a single shared password, unrelated to
// the Google-only employee sign-in. See lib/server-fns.js `ownerLogin`.
export default function OwnerLoginPage() {
  const navigate = useNavigate();
  const login = useServerFn(ownerLogin);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await login({ data: { username, password } });
      if (!res.ok) {
        setError("Incorrect password.");
        setBusy(false);
        return;
      }
      saveOwnerSession(username || "captain", password);
      navigate({ to: "/dashboard" });
    } catch {
      setError("Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <AuthLayout icon={LogIn} title="Captain sign in" subtitle="Manage invite links and connected inboxes">
      <AuthError>{error}</AuthError>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="owner-username">Username</Label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="owner-username"
              autoComplete="username"
              autoFocus
              placeholder="captain"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="h-12 pl-10"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="owner-password">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="owner-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 pl-10"
              required
            />
          </div>
        </div>
        <SubmitButton busy={busy} busyLabel="Signing in...">
          Sign in
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
