/* Plan 70e §2 (shared since 70g): the server's replies as the panel's message bodies. Pure. Every word shown is the
server's `message` or a choice `label`. The app adds no wording about records, and the model's own
text never reaches the app (the 70d server builds every reply from templates). */
import type { Body, PreviewView, ViewKind } from "../view-model.ts";
import type { ServerDraft, ServerReply } from "./types.ts";

/** A live draft, as the panel shows it, with the single-use token Send for approval needs (memory only). */
export type LivePreview = PreviewView & { draftToken: string | null; action: ViewKind };

export function draftPreview(draft: ServerDraft): LivePreview {
  const at = { date: draft.date, startTime: draft.startTime };
  return {
    kind: draft.action,
    action: draft.action,
    patientName: draft.patient?.name ?? "",
    doctorName: draft.doctor.name,
    // The server sends one time: the visit's for a cancel, the one asked for otherwise.
    current: draft.action === "cancel" ? at : null,
    requested: draft.action === "cancel" ? null : at,
    reason: null,
    draftToken: draft.draftToken ?? null,
  };
}

/**
 * The body for a reply, and whether its buttons work. A staff draft can be sent only while it carries
 * a token (the server gives one only at the draft step). A patient draft has no token (patients never
 * create cards, plan 70g): its Confirm opens the appointment API's own confirm step instead.
 */
export function replyBody(reply: ServerReply, opts: { tokenless?: boolean } = {}): { body: Body<LivePreview>; active: boolean } {
  const text = reply.message;
  if (reply.kind === "error") return { body: { type: "error", text }, active: false };
  if (reply.kind === "draft" && reply.draft) {
    const preview = draftPreview(reply.draft);
    return { body: { type: "preview", text, preview }, active: opts.tokenless === true || preview.draftToken !== null };
  }
  const choices = (reply.choices ?? []).map((c) => ({ label: c.label, pick: { field: "handle" as const, handle: c.handle } }));
  if ((reply.kind === "question" || reply.kind === "answer") && choices.length > 0) {
    return { body: { type: "choices", text, choices }, active: true };
  }
  return { body: { type: "text", text }, active: false };
}

/** A reason the server accepts: one line, no control characters, 200 characters at most. Bookings only. */
export function cleanReason(kind: ViewKind, reason: string | undefined): string | undefined {
  if (kind !== "book" || !reason) return undefined;
  const clean = reason
    .replace(/\p{Cc}+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200)
    .trim();
  return clean.length > 0 ? clean : undefined;
}
