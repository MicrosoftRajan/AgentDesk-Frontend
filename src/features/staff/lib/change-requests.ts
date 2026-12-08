/* Visit change requests (plan 55c): labels, allowed actions and error wording. Pure and unit-tested
(test/change-requests.test.ts). The actions mirror the backend's transitions (change-requests.service.ts);
the server still decides, so a stale screen gets a 409 that changeRequestErrorMessage turns into text. */
import type { BadgeTone } from "@/shared/components/ui";

import type { ChangeRequestStatus } from "../../patients/api/types";

export const CHANGE_REQUEST_STATUSES: readonly ChangeRequestStatus[] = [
  "pending",
  "under_review",
  "awaiting_patient_confirmation",
  "approved",
  "rejected",
  "withdrawn",
];

export const OPEN_STATUSES: readonly ChangeRequestStatus[] = ["pending", "under_review", "awaiting_patient_confirmation"];

export const STATUS_LABEL: Record<ChangeRequestStatus, string> = {
  pending: "Pending",
  under_review: "Under review",
  awaiting_patient_confirmation: "Awaiting patient",
  approved: "Approved",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export const STATUS_TONE: Record<ChangeRequestStatus, BadgeTone> = {
  pending: "neutral",
  under_review: "info",
  awaiting_patient_confirmation: "warning",
  approved: "success",
  rejected: "danger",
  withdrawn: "neutral",
};

export const KIND_LABEL: Record<"replace_doctor" | "reschedule", string> = {
  replace_doctor: "Another doctor",
  reschedule: "Another time",
};

/** A status from the URL, or null for anything else. */
export function parseChangeRequestStatus(v: unknown): ChangeRequestStatus | null {
  return typeof v === "string" && (CHANGE_REQUEST_STATUSES as readonly string[]).includes(v) ? (v as ChangeRequestStatus) : null;
}

export const isOpen = (status: ChangeRequestStatus) => OPEN_STATUSES.includes(status);

export type AdminAction = "review" | "takeOver" | "propose" | "pullBack" | "reject" | "phoneConfirm" | "phoneDecline";

/** What an admin may do now. `reviewedByYou` comes from the detail's `review.byYou`. */
export function adminActions(status: ChangeRequestStatus, review: { byYou: boolean } | null): AdminAction[] {
  switch (status) {
    case "pending":
      return ["review", "reject"];
    case "under_review":
      return review && !review.byYou ? ["takeOver", "propose", "reject"] : ["propose", "reject"];
    case "awaiting_patient_confirmation":
      return ["phoneConfirm", "phoneDecline", "pullBack", "reject"];
    default:
      return [];
  }
}

/** The doctor may withdraw only before a proposal was sent to the patient. */
export function doctorCanWithdraw(status: ChangeRequestStatus): boolean {
  return status === "pending" || status === "under_review";
}

type EventLike = { actorRole: string; fromStatus: string | null; toStatus: string; details: unknown };

const field = (details: unknown, key: string): unknown =>
  details && typeof details === "object" ? (details as Record<string, unknown>)[key] : undefined;

const how = (details: unknown) => (field(details, "method") === "phone" ? " (by phone)" : field(details, "method") === "in_app" ? " (in the app)" : "");

/** One line for the request's timeline. Built from the status move and the event's ID-only details. */
export function eventTitle(e: EventLike): string {
  switch (e.toStatus) {
    case "pending":
      return "Doctor reported they can't attend";
    case "under_review":
      if (e.fromStatus === "awaiting_patient_confirmation") {
        return field(e.details, "response") === "declined" ? `Patient declined the proposal${how(e.details)}` : "Proposal pulled back";
      }
      return field(e.details, "takeover") === true ? "Another admin took over the review" : "Review started";
    case "awaiting_patient_confirmation":
      return "Proposal sent to the patient";
    case "approved":
      return `Patient accepted${how(e.details)}. The visit was moved`;
    case "rejected":
      return "Request rejected";
    case "withdrawn":
      return e.actorRole === "doctor" ? "Withdrawn by the doctor" : "Closed: the visit was cancelled or moved";
    default:
      return "Updated";
  }
}

/** Plain text for a refused step. Falls back to the server's own message (it explains 409 NOT_OPEN cases). */
export function changeRequestErrorMessage(error: unknown): string {
  if (!error || typeof error !== "object" || !("code" in error)) return "Something went wrong. Try again.";
  const { code, message } = error as { code: string; message?: string };
  switch (code) {
    case "NETWORK":
      return "You're offline or the server can't be reached.";
    case "CHANGE_REQUEST_EXISTS":
      return "This visit already has an open change request.";
    case "APPOINTMENT_NOT_CHANGEABLE":
      return "This visit can no longer be changed. It may have started, passed or been cancelled.";
    case "CHANGE_REQUEST_NOT_FOUND":
      return "This request no longer exists or isn't yours.";
    case "REPLACEMENT_NOT_ELIGIBLE":
      return "That doctor can't take this visit. Choose another doctor.";
    case "SAME_SLOT":
      return "That's the visit's current doctor and time. Choose a different option.";
    case "SLOT_NOT_AVAILABLE":
      return "That time was just taken. Choose another time.";
    case "PROPOSAL_UNAVAILABLE":
      return "The proposed time is no longer available. Pull the proposal back and propose another.";
    case "CHANGE_REQUEST_NOT_OPEN":
      return message || "The request changed. Reload it and try again.";
    default:
      return message || "Something went wrong. Try again.";
  }
}

/** Whether a refused step means the screen is out of date and should refetch. */
export function isStale(error: unknown): boolean {
  const code = error && typeof error === "object" && "code" in error ? (error as { code: string }).code : "";
  return ["CHANGE_REQUEST_NOT_OPEN", "CHANGE_REQUEST_NOT_FOUND", "CHANGE_REQUEST_EXISTS", "APPOINTMENT_NOT_CHANGEABLE", "PROPOSAL_UNAVAILABLE"].includes(
    code,
  );
}
