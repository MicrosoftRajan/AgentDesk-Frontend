import { refreshAccessToken } from "@/shared/auth/AuthProvider";
import { readSession } from "@/shared/auth/session";

import { ApiError, request, type RequestFile } from "./client";

/**
 * A request as the signed-in user. Adds the access token from the session; when the server says
 * it has run out (401), refreshes once through the shared refresh and retries. Throws ApiError
 * with status 401 when there is no session or the refresh fails, so callers can send the user to
 * sign in.
 */
export async function authedRequest<T>(path: string, init: { method: string; body?: unknown; file?: RequestFile } = { method: "GET" }) {
  const session = readSession();
  if (!session) throw new ApiError(401, "UNAUTHENTICATED", "Please sign in again");
  try {
    return await request<T>(path, { ...init, token: session.accessToken });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    const token = await refreshAccessToken();
    if (!token) throw error;
    return request<T>(path, { ...init, token });
  }
}

/** Builds a query string from defined values only. */
export function query(params: Record<string, string | number | undefined>) {
  const entries = Object.entries(params).filter((e): e is [string, string | number] => e[1] !== undefined);
  if (entries.length === 0) return "";
  return `?${entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&")}`;
}
