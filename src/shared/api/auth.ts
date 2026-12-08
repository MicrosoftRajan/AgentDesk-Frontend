import type { PublicSignupRole, UserRole } from "@/shared/auth/roles";

import { request } from "./client";

export type AuthUser = {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  phone: string | null;
  role: UserRole;
  languagePreference: string;
  avatarUrl: string | null;
  createdAt: string;
};

export type AuthTokens = {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
};

export type AuthResult = {
  user: AuthUser;
  tokens: AuthTokens;
};

/* Public sign-up creates patients only; the server rejects any other role. Staff and doctor
accounts come from an invitation or admin flow. */
export type SignupRole = PublicSignupRole;

export function signUp(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: SignupRole;
}) {
  return request<AuthResult>("/api/v1/auth/signup", { method: "POST", body: input });
}

export function signIn(input: { email: string; password: string }) {
  return request<AuthResult>("/api/v1/auth/signin", { method: "POST", body: input });
}

export function currentUser(token: string) {
  return request<{ user: AuthUser }>("/api/v1/auth/me", { method: "GET", token });
}

export function refreshSession(refreshToken: string) {
  return request<{ tokens: AuthTokens }>("/api/v1/auth/refresh", { method: "POST", body: { refreshToken } });
}

export function endSession(refreshToken: string) {
  return request<void>("/api/v1/auth/logout", { method: "POST", body: { refreshToken } });
}

/** Plan 40: sets a password from an emailed link (staff invitation or password reset). Signs nobody in. */
export function resetPassword(input: { token: string; password: string; confirmPassword: string }) {
  return request<unknown>("/api/v1/auth/reset-password", { method: "POST", body: input });
}
