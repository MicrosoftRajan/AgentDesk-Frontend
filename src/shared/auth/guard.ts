import { useEffect } from "react";
import { router } from "expo-router";

import type { AuthUser } from "@/shared/api/auth";
import { useAuth } from "@/shared/auth/AuthProvider";
import { isAllowed, workspacePath, type UserRole } from "@/shared/auth/roles";

/* Screen-level guard. Signed out → Sign In. Signed in with a role not in `allowed` → that
user's own workspace. Returns the user only when the screen may render. This only decides what
the app shows; the server still checks the token and role on every request. */
export function useRoleGuard(allowed: readonly UserRole[]): AuthUser | null {
  const { status, user } = useAuth();
  const permitted = status === "signedIn" && user !== null && isAllowed(allowed, user.role);

  useEffect(() => {
    if (status === "signedOut" || (status === "signedIn" && !user)) router.replace("/sign-in");
    else if (status === "signedIn" && user && !isAllowed(allowed, user.role)) router.replace(workspacePath(user.role));
  }, [status, user, allowed]);

  return permitted ? user : null;
}
