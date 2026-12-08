const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

/** One invalid field from a 400 VALIDATION_ERROR, e.g. { path: "body.phone", rule: "invalid_format" }. */
export type ApiErrorDetail = { path: string; rule?: string; message?: string };

/** A free time the server offers instead, with 409 SLOT_NOT_AVAILABLE. */
export type ApiSlotAlternative = { startTime: string; endTime: string };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ApiErrorDetail[] = [],
    readonly alternatives: ApiSlotAlternative[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ErrorBody = {
  success?: false;
  error?: { code?: string; message?: string; details?: ApiErrorDetail[]; alternatives?: ApiSlotAlternative[] };
};

/** Raw bytes sent as the whole body with their own Content-Type (plan 49c: a record file). Never stored. */
export type RequestFile = { body: Blob; type: string };

export async function request<T>(path: string, init: { method: string; body?: unknown; file?: RequestFile; token?: string }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: init.method,
      headers: {
        Accept: "application/json",
        ...(init.file ? { "Content-Type": init.file.type } : init.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.file ? init.file.body : init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Could not reach the server");
  }

  if (response.status === 204) return undefined as T;

  const json = (await response.json().catch(() => null)) as { success?: boolean; data?: T; error?: ErrorBody["error"] } | null;
  if (!response.ok || !json || json.success !== true || json.data === undefined) {
    throw new ApiError(
      response.status,
      json?.error?.code ?? "INTERNAL_SERVER_ERROR",
      json?.error?.message ?? "Something went wrong",
      Array.isArray(json?.error?.details) ? json.error.details : [],
      Array.isArray(json?.error?.alternatives) ? json.error.alternatives : [],
    );
  }
  return json.data;
}
