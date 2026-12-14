/* Plan 70e §4: real approval cards (`/api/v1/ai/actions`) as the approval screens' existing rows. Pure,
so it is unit-tested. It never reads the sample store; it only reuses the demo screens' view types.
- Who may decide is the server's call (`canDecide`). The reasons shown match the server's: own card,
  expired, already decided.
- A pending card past its expiry shows as expired straight away, before the server's sweep runs.
- Times are clinic time (Asia/Kolkata), as the server sends them. */
import type { ServerCard, ServerCardStatus } from "../api/ai-types.ts";
import type { HistoryAction } from "../demo/types.ts";
import type { ApprovalFilter, BlockedReason, HistoryView, RequestView } from "./approvals.ts";

export type CardCounts = Record<ServerCardStatus, number>;

/** The status a viewer should see now: a pending card past its expiry is expired. */
export function effectiveStatus(card: Pick<ServerCard, "status" | "expiresAt">, now: Date): ServerCardStatus {
  return card.status === "pending" && Date.parse(card.expiresAt) <= now.getTime() ? "expired" : card.status;
}

export function cardBlockedReason(card: ServerCard, viewerIsAdmin: boolean, now: Date): BlockedReason {
  if (!viewerIsAdmin) return "not-admin";
  const status = effectiveStatus(card, now);
  if (status === "expired") return "expired";
  if (status !== "pending") return "decided";
  if (card.sentByMe) return "own";
  return null;
}

const sender = (card: ServerCard) => (card.sentByMe ? "You" : card.requestedBy.name);

export function cardToRequestView(card: ServerCard, viewerIsAdmin: boolean, now: Date): RequestView {
  const status = effectiveStatus(card, now);
  const blocked = cardBlockedReason(card, viewerIsAdmin, now);
  // After an approved reschedule the visit already sits at the new time, so its old time is unknown.
  const visitKnown = card.action !== "book" && card.appointment !== null && !(card.action === "reschedule" && status === "approved");
  return {
    id: card.id,
    kind: card.action,
    status,
    patient: card.patient ? { id: card.patient.id, fullName: card.patient.name, dateOfBirth: null } : null,
    doctor: card.doctor ? { id: card.doctor.id, fullName: card.doctor.name, specialization: card.doctor.specialization } : null,
    original: visitKnown && card.appointment ? { date: card.appointment.date, startTime: card.appointment.startTime, endTime: null, status: null } : null,
    requested: card.action === "cancel" ? null : { date: card.date, startTime: card.startTime },
    // The card's reason is the booking's visit reason (shown as such on the detail screen), not a "why".
    reason: null,
    note: card.decisionNote,
    requestedByLabel: sender(card),
    decidedByLabel: card.decidedBy?.name ?? null,
    createdAt: card.createdAt,
    expiresAt: card.expiresAt,
    decidedAt: card.decidedAt,
    expiresInMs: status === "pending" ? Math.max(0, Date.parse(card.expiresAt) - now.getTime()) : null,
    canDecide: blocked === null && card.canDecide,
    blockedReason: blocked,
    // The server checks the time again on approval; there is no live free-time check on a card.
    slotStillFree: null,
    resultVisit: null,
  };
}

/** Pending: oldest first (review order). Everything else: most recent activity first. Same as the sample screens. */
export function filterCards(cards: ServerCard[], filter: ApprovalFilter, now: Date): ServerCard[] {
  const at = (c: ServerCard) => c.decidedAt ?? c.createdAt;
  if (filter === "pending") {
    return cards.filter((c) => effectiveStatus(c, now) === "pending").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  const rows = filter === "all" ? [...cards] : cards.filter((c) => effectiveStatus(c, now) === filter);
  return rows.sort((a, b) => at(b).localeCompare(at(a)));
}

/** One card's timeline, oldest first: sent, then decided or expired. Built from the card itself. */
export function cardHistory(card: ServerCard, now: Date): HistoryView[] {
  const status = effectiveStatus(card, now);
  const items: HistoryView[] = [
    { id: `${card.id}:submitted`, requestId: card.id, action: "submitted", at: card.createdAt, label: `Sent by ${card.sentByMe ? "you" : card.requestedBy.name}` },
  ];
  if ((status === "approved" || status === "rejected") && card.decidedAt) {
    const action: HistoryAction = status;
    items.push({
      id: `${card.id}:${status}`,
      requestId: card.id,
      action,
      at: card.decidedAt,
      label: `${status === "approved" ? "Approved" : "Rejected"} by ${card.decidedBy?.name ?? "an admin"}`,
    });
  } else if (status === "expired") {
    items.push({ id: `${card.id}:expired`, requestId: card.id, action: "expired", at: card.expiresAt, label: "Expired automatically" });
  }
  return items;
}

/** Every card's activity, newest first. */
export function recentCardHistory(cards: ServerCard[], now: Date, limit = 50): HistoryView[] {
  return cards
    .flatMap((c) => cardHistory(c, now))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
}

/** A total for the "All" chip. */
export const countTotal = (c: CardCounts) => c.pending + c.approved + c.rejected + c.expired;

/** Staff-facing text for a refused approve or reject. The wording matches the sample screens. */
export function cardRefusal(error: { code?: string; alternatives?: { startTime: string }[] } | null, formatTime: (t: string) => string): string {
  switch (error?.code) {
    case "SLOT_NOT_AVAILABLE": {
      const alts = (error.alternatives ?? []).map((a) => formatTime(a.startTime));
      const nearby = alts.length > 0 ? ` Free nearby: ${alts.join(", ")}.` : "";
      return `That time is no longer free.${nearby} Reject this request so the front desk can send a new time.`;
    }
    case "ACTION_NOT_PENDING":
      return "This request has already been decided or has expired.";
    case "SELF_DECISION":
      return "You sent this request. Another admin must approve or reject it.";
    case "APPOINTMENT_NOT_CHANGEABLE":
      return "The visit can no longer be changed. Reject this request instead.";
    case "ACTION_NOT_FOUND":
      return "This request no longer exists.";
    case "NETWORK":
      return "You're offline or the server can't be reached. Nothing was changed.";
    default:
      return "Something went wrong. Nothing was changed. Please try again.";
  }
}
