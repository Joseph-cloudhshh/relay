import { LogIn } from "lucide-react";
import { useState } from "react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, GoogleButton } from "@/components/auth/parts";
import { safeReturnTo } from "@/lib/authReturnTo";

// The /worker-login page. Employees have exactly one way in: Google. There is no
// email/password form and no "create an account" path — signing in with Google
// *is* the account. ?returnTo= (or the platform's ?from_url=) is where the visitor
// goes afterwards — the login gate and the join page send people here with it.
export function LoginPage() {
  const returnTo = safeReturnTo();
  const [error, setError] = useState("");

  return (
    <AuthLayout icon={LogIn} title="Welcome" subtitle="Sign in with your Google account to continue">
      <AuthError>{error}</AuthError>
      <GoogleButton returnTo={returnTo} onError={setError} />
    </AuthLayout>
  );
}
