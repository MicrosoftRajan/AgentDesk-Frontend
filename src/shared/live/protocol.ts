/* The live-socket protocol (plans 22 and 46a), kept free of React and React Native so it can be
tested with node:test. LiveProvider is the only runtime user.

Events are signals only: IDs, never names or phone numbers. A screen that hears one refetches
through the REST API, so the server's role checks still decide what it may show. */

export type LiveEvent =
  | { type: "appointment.changed"; appointmentId: string }
  | { type: "slots.changed"; doctorId: string; date: string }
  | { type: "ai_action.changed"; actionId: string }
  /* Plan 39b: the signed-in user's own notifications changed. No ID: refetch the list. */
  | { type: "notifications.changed" }
  /* Plan 48b: a visit's saved prescription changed (sent to that doctor and that patient only). */
  | { type: "prescriptions.changed"; appointmentId: string }
  /* Plan 49c: the signed-in patient's own medical records changed. No ID: refetch the list. */
  | { type: "medical_records.changed" }
  /* Plan 54: the signed-in patient's own favourite doctors changed (another device). No ID: refetch. */
  | { type: "favourites.changed" }
  /* Plan 55c: a visit change request changed (sent to admins, the requesting doctor, and the patient
  once a proposal was sent). Only the request id: refetch through the REST API. */
  | { type: "change_request.changed"; requestId: string };

/* Must match the server's close codes in backend/src/modules/live/live.server.ts. */
export const CLOSE_INVALID_TOKEN = 4401;
export const CLOSE_INVALID_MESSAGE = 4400;
export const CLOSE_TOO_MANY = 4429;

export const MAX_BACKOFF_MS = 30_000;
/* Same window the staff screens use (features/staff/hooks/useSections.ts LIVE_DEBOUNCE_MS). */
export const LIVE_COALESCE_MS = 400;

const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/* Returns a known, well-formed event, "ready", or null for anything else (ignored). */
export function parseEvent(raw: unknown): LiveEvent | "ready" | null {
  if (typeof raw !== "string") return null;
  let data: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    data = parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  switch (data.type) {
    case "ready":
      return "ready";
    case "appointment.changed":
      return isId(data.appointmentId) ? { type: data.type, appointmentId: data.appointmentId } : null;
    case "slots.changed":
      return isId(data.doctorId) && isDate(data.date) ? { type: data.type, doctorId: data.doctorId, date: data.date } : null;
    case "ai_action.changed":
      return isId(data.actionId) ? { type: data.type, actionId: data.actionId } : null;
    case "notifications.changed":
      return { type: data.type };
    case "prescriptions.changed":
      return isId(data.appointmentId) ? { type: data.type, appointmentId: data.appointmentId } : null;
    case "medical_records.changed":
      return { type: data.type };
    case "favourites.changed":
      return { type: data.type };
    case "change_request.changed":
      return isId(data.requestId) ? { type: data.type, requestId: data.requestId } : null;
    default:
      return null;
  }
}

/* What to do when the socket closes.
- refresh: the token ran out or access changed; refresh it, then reconnect.
- stop: the server refused our message; retrying would loop.
- retry-slow: too many sockets for this user; back off further.
- retry: anything else (network drop, server restart). */
export type CloseAction = "refresh" | "stop" | "retry-slow" | "retry";

export function closeAction(code: number): CloseAction {
  if (code === CLOSE_INVALID_TOKEN) return "refresh";
  if (code === CLOSE_INVALID_MESSAGE) return "stop";
  if (code === CLOSE_TOO_MANY) return "retry-slow";
  return "retry";
}

/* Exponential backoff with jitter: between half and all of min(30 s, 1 s · 2^attempt). */
export function backoffDelay(attempt: number, random: number = Math.random()): number {
  const base = Math.min(MAX_BACKOFF_MS, 1_000 * 2 ** Math.max(0, attempt));
  return base * (0.5 + Math.min(1, Math.max(0, random)) / 2);
}
