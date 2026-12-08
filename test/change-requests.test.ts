/// <reference types="node" />
/* Visit change requests in the app (plan 55c): labels, allowed actions per role and status, error
wording, the live event, the notification icon fallback, and static rules that keep the doctor's
reason away from patients and the real flow away from demo data. Run with `npm test`. */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { notificationIcon, NOTIFICATION_ICONS } from "../src/features/patients/lib/notifications.ts";
import {
  adminActions,
  CHANGE_REQUEST_STATUSES,
  changeRequestErrorMessage,
  doctorCanWithdraw,
  eventTitle,
  isOpen,
  isStale,
  parseChangeRequestStatus,
  STATUS_LABEL,
  STATUS_TONE,
} from "../src/features/staff/lib/change-requests.ts";
import { parseEvent } from "../src/shared/live/protocol.ts";

const read = (p: string) => readFileSync(p, "utf8");
/** Source without comments, so a comment saying "never the demo fixtures" doesn't count as a use. */
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, "$1");
const ID = "3a000000-0000-4000-8000-000000000001";
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

describe("change request labels and actions (55c)", () => {
  it("labels and tones every backend status", () => {
    assert.deepEqual([...CHANGE_REQUEST_STATUSES], ["pending", "under_review", "awaiting_patient_confirmation", "approved", "rejected", "withdrawn"]);
    assert.deepEqual(
      CHANGE_REQUEST_STATUSES.map((s) => STATUS_TONE[s]),
      ["neutral", "info", "warning", "success", "danger", "neutral"],
    );
    for (const s of CHANGE_REQUEST_STATUSES) assert.ok(STATUS_LABEL[s].length > 0);
    assert.deepEqual(
      CHANGE_REQUEST_STATUSES.filter(isOpen),
      ["pending", "under_review", "awaiting_patient_confirmation"],
    );
  });

  it("offers an admin only the steps the backend allows from each status", () => {
    assert.deepEqual(adminActions("pending", null), ["review", "reject"]);
    assert.deepEqual(adminActions("under_review", { byYou: true }), ["propose", "reject"]);
    assert.deepEqual(adminActions("under_review", null), ["propose", "reject"]);
    assert.deepEqual(adminActions("under_review", { byYou: false }), ["takeOver", "propose", "reject"]);
    assert.deepEqual(adminActions("awaiting_patient_confirmation", { byYou: true }), ["phoneConfirm", "phoneDecline", "pullBack", "reject"]);
    for (const s of ["approved", "rejected", "withdrawn"] as const) assert.deepEqual(adminActions(s, null), [], s);
    // Propose is never offered while a proposal is out: the admin pulls back first.
    assert.ok(!adminActions("awaiting_patient_confirmation", null).includes("propose"));
  });

  it("lets the doctor withdraw only before a proposal was sent", () => {
    assert.deepEqual(
      CHANGE_REQUEST_STATUSES.filter(doctorCanWithdraw),
      ["pending", "under_review"],
    );
  });

  it("reads status filters from the URL and ignores anything else", () => {
    assert.equal(parseChangeRequestStatus("under_review"), "under_review");
    for (const v of [undefined, "", "open", "PENDING", ["pending"]]) assert.equal(parseChangeRequestStatus(v), null);
  });
});

describe("change request timeline (55c)", () => {
  const e = (fromStatus: string | null, toStatus: string, details: unknown = null, actorRole = "admin") => ({ actorRole, fromStatus, toStatus, details });

  it("turns each backend event into one plain line", () => {
    assert.equal(eventTitle(e(null, "pending", { kind: "replace_doctor", isEmergency: true }, "doctor")), "Doctor reported they can't attend");
    assert.equal(eventTitle(e("pending", "under_review", { takeover: false })), "Review started");
    assert.equal(eventTitle(e("under_review", "under_review", { takeover: true })), "Another admin took over the review");
    assert.equal(eventTitle(e("under_review", "awaiting_patient_confirmation", { proposal: {} })), "Proposal sent to the patient");
    assert.equal(
      eventTitle(e("awaiting_patient_confirmation", "under_review", { response: "declined", method: "in_app" }, "patient")),
      "Patient declined the proposal (in the app)",
    );
    assert.equal(
      eventTitle(e("awaiting_patient_confirmation", "under_review", { response: "declined", method: "phone" }, "receptionist")),
      "Patient declined the proposal (by phone)",
    );
    assert.equal(eventTitle(e("awaiting_patient_confirmation", "under_review", { response: null, proposal: {} })), "Proposal pulled back");
    assert.equal(
      eventTitle(e("awaiting_patient_confirmation", "approved", { response: "accepted", method: "phone" }, "admin")),
      "Patient accepted (by phone). The visit was moved",
    );
    assert.equal(eventTitle(e("under_review", "rejected")), "Request rejected");
    assert.equal(eventTitle(e("pending", "withdrawn", null, "doctor")), "Withdrawn by the doctor");
    assert.equal(eventTitle(e("pending", "withdrawn", null, "patient")), "Closed: the visit was cancelled or moved");
  });
});

describe("change request errors (55c)", () => {
  const err = (code: string, message = "server text") => ({ code, message, status: 409 });

  it("explains every refusal the backend can send", () => {
    for (const code of [
      "CHANGE_REQUEST_EXISTS",
      "APPOINTMENT_NOT_CHANGEABLE",
      "CHANGE_REQUEST_NOT_FOUND",
      "REPLACEMENT_NOT_ELIGIBLE",
      "SAME_SLOT",
      "SLOT_NOT_AVAILABLE",
      "PROPOSAL_UNAVAILABLE",
    ]) {
      const text = changeRequestErrorMessage(err(code));
      assert.ok(text.length > 10 && text !== "server text", code);
    }
    // NOT_OPEN has several server messages ("Pull back the current proposal first", ...): keep them.
    assert.equal(changeRequestErrorMessage(err("CHANGE_REQUEST_NOT_OPEN", "Pull back the current proposal first")), "Pull back the current proposal first");
    assert.equal(changeRequestErrorMessage(err("VALIDATION_ERROR", "Request is invalid")), "Request is invalid");
    assert.equal(changeRequestErrorMessage(new Error("x")), "Something went wrong. Try again.");
  });

  it("refetches only when the refusal means the screen is out of date", () => {
    for (const code of ["CHANGE_REQUEST_NOT_OPEN", "CHANGE_REQUEST_NOT_FOUND", "PROPOSAL_UNAVAILABLE", "CHANGE_REQUEST_EXISTS"]) {
      assert.equal(isStale(err(code)), true, code);
    }
    for (const code of ["SLOT_NOT_AVAILABLE", "VALIDATION_ERROR", "NETWORK"]) assert.equal(isStale(err(code)), false, code);
  });
});

describe("live event and notifications (55c)", () => {
  it("parses change_request.changed with its id only", () => {
    assert.deepEqual(parseEvent(JSON.stringify({ type: "change_request.changed", requestId: ID })), { type: "change_request.changed", requestId: ID });
    assert.deepEqual(parseEvent(JSON.stringify({ type: "change_request.changed", requestId: ID, reason: "x" })), {
      type: "change_request.changed",
      requestId: ID,
    });
    assert.equal(parseEvent(JSON.stringify({ type: "change_request.changed" })), null);
    assert.equal(parseEvent(JSON.stringify({ type: "change_request.changed", requestId: "x".repeat(65) })), null);
  });

  it("has icons for the patient's new types and a bell for unknown ones", () => {
    assert.equal(NOTIFICATION_ICONS.confirmation_needed, "clock");
    assert.equal(NOTIFICATION_ICONS.proposal_withdrawn, "calendar-remove");
    assert.equal(NOTIFICATION_ICONS.reassigned, "calendar-sync");
    assert.equal(notificationIcon("reassigned"), "calendar-sync");
    assert.equal(notificationIcon("something_new"), "bell");
    assert.equal(notificationIcon("toString"), "bell");
    assert.match(read("src/features/patients/components/notifications/NotificationsScreen.tsx"), /notificationIcon\(n\.type\)/);
  });

  it("refreshes the lists and the detail on the live event", () => {
    const hooks = read("src/features/staff/hooks/useChangeRequests.ts");
    assert.match(hooks, /useLiveEvent\("change_request\.changed", list\.refresh\)/);
    assert.match(hooks, /e\.requestId === id \? refresh\(\)/);
  });
});

describe("patient side never sees the doctor's reason (55c)", () => {
  const card = code("src/features/appointments/components/ProposalCard.tsx");
  const api = code("src/features/appointments/api/change-requests.ts");

  it("answers through confirm and decline only, with an empty body", () => {
    assert.match(api, /"confirm"\), \{ method: "POST", body: \{\} \}/);
    assert.match(api, /"decline"\), \{ method: "POST", body: \{\} \}/);
    assert.ok(!/method:\s*"phone"|"phone"/.test(api), "the patient never sends method");
    assert.ok(!/fixtures|demoClinic/.test(api), "real API only");
    // No GET of the staff request view, and no import of the staff API (which has the reason).
    assert.ok(!/features\/staff|getChangeRequest/.test(api + card));
  });

  it("the proposal card reads only pendingChange: no reason, kind, events or notes", () => {
    assert.ok(!/\.reason\b|\.kind\b|\.events\b|isEmergency|\bnote\b/.test(card));
    assert.match(read("src/features/appointments/components/AppointmentDetailsScreen.tsx"), /a\.pendingChange\?\.proposed/);
  });
});

describe("real flow stays separate from demo data and roles (55c)", () => {
  const files = [
    "src/features/staff/api/change-requests.ts",
    "src/features/staff/hooks/useChangeRequests.ts",
    "src/features/staff/lib/change-requests.ts",
    "src/features/staff/components/TimeBox.tsx",
    ...walk("src/features/staff/components/change-requests"),
    ...walk("src/features/staff/components/doctor/requests"),
    "src/features/staff/components/doctor/appointments/CantAttendDialog.tsx",
  ];

  it("imports no demo store, fixtures or approval screens", () => {
    for (const f of files) {
      const src = code(f);
      assert.ok(!/\/demo\b|demo\/|fixtures|staffDemo|doctorDemo|components\/approvals|\.\.\/approvals\//.test(src), f);
    }
  });

  it("the doctor's screens can only open and withdraw a request", () => {
    for (const f of walk("src/features/staff/components/doctor").filter((p) => p.endsWith(".tsx"))) {
      const src = read(f);
      assert.ok(!/proposeChange|pullBackProposal|rejectChangeRequest|recordPhoneAnswer|startReview|getChangeRequestOptions/.test(src), f);
    }
  });

  it("free times for a proposal come only from the options endpoint", () => {
    const panel = read("src/features/staff/components/change-requests/ProposePanel.tsx");
    assert.match(panel, /useChangeRequestOptions\(request\.id, date\)/);
    assert.ok(!/getStaffAvailability|useAvailability|sampleSlots/.test(panel));
    assert.match(read("src/features/staff/api/change-requests.ts"), /\/options\$\{query\(\{ date \}\)\}/);
  });

  it("visit changes exist only in the admin workspace; my requests only in the doctor's", () => {
    assert.ok(existsSync("src/app/staff/admin/visit-changes/index.tsx"));
    assert.ok(existsSync("src/app/staff/doctor/requests/[id].tsx"));
    assert.ok(!existsSync("src/app/staff/receptionist/visit-changes"));
    assert.ok(!existsSync("src/app/patient/change-requests"));
  });

  it("phone answers send method phone; reject sends its required note", () => {
    const api = read("src/features/staff/api/change-requests.ts");
    assert.match(api, /withNote\(\{ method: "phone" \}, note\)/);
    assert.match(api, /\/reject`, \{ note: note\.trim\(\) \}/);
  });
});
