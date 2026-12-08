import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { ApiError } from "@/shared/api/client";
import { currentUser, endSession, refreshSession, signIn as signInRequest, signUp as signUpRequest, type AuthUser, type SignupRole } from "@/shared/api/auth";
import { isUserRole } from "@/shared/auth/roles";
import { clearSession, hydrateSession, readSession, writeSession } from "@/shared/auth/session";
import { withTimeout } from "@/shared/lib/timeout";

/* A user is only accepted with one of the four known roles, taken from the server's response.
Anything else never reaches a workspace: the session is dropped and the user stays signed out. */
class UnknownRoleError extends ApiError {
  constructor() {
    super(403, "UNKNOWN_ROLE", "This account cannot open a workspace. Contact your clinic.");
  }
}

function acceptUser(user: AuthUser): AuthUser {
  if (!isUserRole(user.role)) {
    clearSession();
    throw new UnknownRoleError();
  }
  return user;
}

type Status = "loading" | "signedOut" | "signedIn";

type AuthContextValue = {
  status: Status;
  user: AuthUser | null;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signUp: (input: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
    role: SignupRole;
  }) => Promise<AuthUser>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Session restore at startup gives up after this, so the launch screen always settles (plan 61). */
export const RESTORE_TIMEOUT_MS = 15_000;

let refreshing: Promise<string | null> | null = null;

function refreshOnce(refreshToken: string): Promise<string | null> {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const data = await refreshSession(refreshToken);
        writeSession(data.tokens);
        return data.tokens.accessToken;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) clearSession();
        return null;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

/* For long-lived connections (the live socket): returns a new access token after the server
says the old one ran out, or null when the session is gone and the user must sign in again.
Shares the single in-flight refresh with the rest of the app. */
export async function refreshAccessToken(): Promise<string | null> {
  const session = readSession();
  if (!session) return null;
  return refreshOnce(session.refreshToken);
}

async function loadUser(): Promise<AuthUser | null> {
  // Native keeps the session in secure storage, which is read asynchronously (plan 46a).
  await hydrateSession();
  const session = readSession();
  if (!session) return null;
  try {
    const data = await currentUser(session.accessToken);
    return acceptUser(data.user);
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== "AUTH_INVALID_TOKEN") throw error;
  }
  const token = await refreshOnce(session.refreshToken);
  if (!token) return null;
  const data = await currentUser(token);
  return acceptUser(data.user);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Plan 61: an unreachable server cannot hold startup forever. A timeout keeps the stored
    // session and lands on signed out, like any other restore failure.
    withTimeout(loadUser(), RESTORE_TIMEOUT_MS)
      .then((next) => {
        if (cancelled) return;
        setUser(next);
        setStatus(next ? "signedIn" : "signedOut");
      })
      .catch(() => {
        if (cancelled) return;
        if (!readSession()) clearSession();
        setUser(null);
        setStatus("signedOut");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      async signIn(email, password) {
        const result = await signInRequest({ email: email.trim(), password });
        writeSession(result.tokens);
        const account = acceptUser(result.user);
        setUser(account);
        setStatus("signedIn");
        return account;
      },
      async signUp(input) {
        const result = await signUpRequest({
          fullName: input.fullName.trim(),
          email: input.email.trim(),
          password: input.password,
          confirmPassword: input.confirmPassword,
          role: input.role,
        });
        writeSession(result.tokens);
        const account = acceptUser(result.user);
        setUser(account);
        setStatus("signedIn");
        return account;
      },
      async signOut() {
        const session = readSession();
        clearSession();
        setUser(null);
        setStatus("signedOut");
        if (!session) return;
        try {
          await endSession(session.refreshToken);
        } catch {
          // The session is already gone from this device.
        }
      },
    }),
    [status, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
