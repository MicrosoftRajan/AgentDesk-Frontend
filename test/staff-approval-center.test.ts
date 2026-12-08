/// <reference types="node" />
/* Plan 36b: Admin Approval Center view logic, navigation and isolation. Run with `npm test`. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";

import { approve, submitRequest } from "../src/features/staff/demo/rules.ts";
import { SAMPLE_ADMIN, SAMPLE_RECEPTIONIST, seedStaffDemo } from "../src/features/staff/demo/seed.ts";
import type { Actor, StaffDemoState } from "../src/features/staff/demo/types.ts";
import {
  approveQuestion,
  blockedReason,
  expiryLabel,
  filterRequests,
  historyFor,
  parseApprovalFilter,
  recentHistory,
  refusalMessage,
  toRequestView,
} from "../src/features/staff/lib/approvals.ts";
import { activeStaffItem, navFor, staffPageTitle } from "../src/features/staff/nav.ts";
import { staffPaths } from "../src/features/staff/paths.ts";

/* Wednesday 2 Dec 2026, 10:00 in India. Sample working days: Thu 3, Fri 4, Sat 5 Dec. */
const NOW = new Date("2026-12-02T04:30:00Z");
const TODAY = "2026-12-02";
const D2 = "2026-12-04";
const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

const ME: Actor = { userId: "real-admin-id", role: "admin" };
const RECEPTION = SAMPLE_RECEPTIONIST;
const seed = () => seedStaffDemo(NOW);
const req = (s: StaffDemoState, id: string) => s.requests.find((r) => r.id === id)!;
function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  assert.equal(r.ok, true);
  return r as Extract<T, { ok: true }>;
}

describe("request view", () => {
  it("shows patient, doctor, original and requested time, and who sent it", () => {
    const s = seed();
    const v = toRequestView(s, req(s, "sreq-2"), ME, NOW);
    assert.equal(v.patient?.fullName, "Vikram Singh (Sample)");
    assert.equal(v.doctor?.fullName, "Dr Arjun Mehta (Sample)");
    assert.deepEqual(v.original, { date: "2026-12-03", startTime: "10:00", endTime: "10:20", status: "scheduled" });
    assert.deepEqual(v.requested, { date: D2, startTime: "11:00" });
    assert.equal(v.requestedByLabel, "A receptionist");
    assert.equal(v.expiresInMs, 18 * 60_000);
    assert.equal(v.canDecide, true);
    assert.equal(v.slotStillFree, true);
    assert.ok(!("phone" in (v.patient ?? {})));
  });

  it("labels the viewer's own request 'You' and blocks the decision", () => {
    const sub = ok(submitRequest(seed(), { kind: "cancel", visitId: "svis-7" }, ME, NOW));
    const v = toRequestView(sub.state, sub.request, ME, NOW);
    assert.equal(v.requestedByLabel, "You");
    assert.equal(v.blockedReason, "own");
    assert.equal(v.canDecide, false);
    assert.equal(toRequestView(sub.state, sub.request, SAMPLE_ADMIN, NOW).requestedByLabel, "Another admin");
    assert.equal(toRequestView(sub.state, sub.request, SAMPLE_ADMIN, NOW).canDecide, true);
  });

  it("blocks every non-pending state, overdue requests and non-admins", () => {
    const s = seed();
    assert.equal(blockedReason(req(s, "sreq-4"), ME, NOW), "decided");
    assert.equal(blockedReason(req(s, "sreq-5"), ME, NOW), "decided");
    assert.equal(blockedReason(req(s, "sreq-6"), ME, NOW), "expired");
    assert.equal(blockedReason(req(s, "sreq-3"), ME, later(2)), "expired", "overdue but not yet swept");
    assert.equal(blockedReason(req(s, "sreq-1"), RECEPTION, NOW), "not-admin");
    assert.equal(blockedReason(req(s, "sreq-1"), ME, NOW), null);
    assert.equal(toRequestView(s, req(s, "sreq-4"), ME, NOW).expiresInMs, null);
  });

  it("re-checks the requested slot: it shows as taken once another approval used it", () => {
    const sub = ok(submitRequest(seed(), { kind: "reschedule", visitId: "svis-8", date: D2, startTime: "11:00" }, RECEPTION, NOW));
    assert.equal(toRequestView(sub.state, sub.request, ME, NOW).slotStillFree, true);
    const first = ok(approve(sub.state, "sreq-2", ME, NOW));
    assert.equal(toRequestView(first.state, req(first.state, sub.request.id), ME, NOW).slotStillFree, false);
    const done = toRequestView(first.state, req(first.state, "sreq-2"), ME, NOW);
    assert.deepEqual(done.resultVisit, { date: D2, startTime: "11:00", endTime: "11:20" });
    assert.equal(done.slotStillFree, null);
    assert.equal(done.decidedByLabel, "You");
  });

  it("asks a clear question before approving", () => {
    const s = seed();
    assert.equal(
      approveQuestion(toRequestView(s, req(s, "sreq-1"), ME, NOW), TODAY),
      "Cancel Riya Sharma (Sample)'s visit with Dr Kavya Rao (Sample) on Tomorrow · 9:00 AM?",
    );
    assert.equal(
      approveQuestion(toRequestView(s, req(s, "sreq-2"), ME, NOW), TODAY),
      "Move Vikram Singh (Sample)'s visit with Dr Arjun Mehta (Sample) from Tomorrow · 10:00 AM to Fri, 4 Dec · 11:00 AM?",
    );
  });
});

describe("filters", () => {
  it("pending is oldest first; the others are most recent first; junk means pending", () => {
    const s = seed();
    assert.deepEqual(filterRequests(s, "pending").map((r) => r.id), ["sreq-3", "sreq-2", "sreq-1"]);
    assert.deepEqual(filterRequests(s, "approved").map((r) => r.id), ["sreq-4"]);
    assert.deepEqual(filterRequests(s, "rejected").map((r) => r.id), ["sreq-5"]);
    assert.deepEqual(filterRequests(s, "expired").map((r) => r.id), ["sreq-6"]);
    assert.equal(filterRequests(s, "all").length, 6);
    assert.equal(filterRequests(s, "all")[0]!.id, "sreq-1", "newest activity first");
    assert.equal(parseApprovalFilter("approved"), "approved");
    assert.equal(parseApprovalFilter("drop table"), "pending");
    assert.equal(parseApprovalFilter(undefined), "pending");
    assert.equal(parseApprovalFilter(["all"]), "pending");
  });
});

describe("history", () => {
  it("one request's timeline is oldest first with readable labels", () => {
    const s = seed();
    assert.deepEqual(
      historyFor(s, "sreq-5", ME).map((h) => h.label),
      ["Sent by a receptionist", "Rejected by another admin"],
    );
    assert.deepEqual(
      historyFor(s, "sreq-6", ME).map((h) => h.label),
      ["Sent by a receptionist", "Expired automatically"],
    );
    const mine = ok(approve(s, "sreq-1", ME, NOW));
    assert.equal(historyFor(mine.state, "sreq-1", ME).at(-1)!.label, "Approved by you");
  });

  it("recent activity is newest first and limited", () => {
    const s = seed();
    const all = recentHistory(s, ME);
    assert.equal(all.length, s.history.length);
    assert.ok(all[0]!.at >= all.at(-1)!.at);
    assert.equal(recentHistory(s, ME, 2).length, 2);
  });
});

describe("messages", () => {
  it("every refusal has staff-facing text, and a taken slot lists nearby times", () => {
    const codes = [
      "FORBIDDEN",
      "NOT_FOUND",
      "NOT_PENDING",
      "EXPIRED",
      "VISIT_NOT_CHANGEABLE",
      "DUPLICATE_REQUEST",
      "SAME_TIME",
      "OUTSIDE_WINDOW",
      "SLOT_NOT_AVAILABLE",
      "INVALID_INPUT",
      "SELF_DECISION",
    ] as const;
    for (const code of codes) assert.ok(refusalMessage({ code }).length > 10, code);
    assert.equal(
      refusalMessage({ code: "SLOT_NOT_AVAILABLE", alternatives: [{ startTime: "11:20", endTime: "11:40" }, { startTime: "11:40", endTime: "12:00" }] }),
      "That time is no longer free. Free nearby: 11:20 AM, 11:40 AM. Reject this request so the front desk can send a new time.",
    );
  });

  it("expiry text turns urgent under five minutes", () => {
    assert.deepEqual(expiryLabel(12 * 60_000 + 30_000), { text: "Expires in 12 min", urgent: false });
    assert.deepEqual(expiryLabel(4 * 60_000), { text: "Expires in 4 min", urgent: true });
    assert.deepEqual(expiryLabel(30_000), { text: "Expires in under a minute", urgent: true });
    assert.deepEqual(expiryLabel(0), { text: "Expired", urgent: true });
  });
});

describe("navigation", () => {
  it("without demo mode, no demo items (plan 40 added Staff, plan 55c Visit changes: 6 admin items)", () => {
    assert.equal(navFor("admin").length, 6);
    assert.equal(navFor("receptionist").length, 4);
    assert.equal(navFor("admin", false).some((i) => i.key === "approvals"), false);
  });

  it("demo mode adds Approvals for admins only", () => {
    assert.equal(navFor("admin", true).at(-1)!.href, "/staff/admin/approvals");
    // Plan 36c: receptionists get My Requests in demo mode, never the Approval Center.
    assert.ok(!navFor("receptionist", true).some((i) => i.key === "approvals" || i.href.includes("approvals")));
    assert.equal(activeStaffItem("admin", "/staff/admin/approvals/sreq-1", true)?.key, "approvals");
    assert.equal(staffPageTitle("admin", "/staff/admin/approvals", true), "Approvals");
    assert.equal(activeStaffItem("admin", "/staff/admin/approvals", false), undefined);
  });

  it("approval links carry only the filter and the request id", () => {
    assert.equal(staffPaths.approvals(), "/staff/admin/approvals");
    assert.equal(staffPaths.approvals("pending"), "/staff/admin/approvals");
    assert.equal(staffPaths.approvals("expired"), "/staff/admin/approvals?status=expired");
    assert.equal(staffPaths.approval("a/b c"), "/staff/admin/approvals/a%2Fb%20c");
  });
});

describe("isolation", () => {
  const SRC = join(import.meta.dirname, "../src");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [relative(SRC, p)] : [];
    });
  const files = walk(SRC);

  it("only the demo entry point loads the sample seed", () => {
    const loaders = files.filter((f) => /["'][^"']*\/seed(\.ts)?["']/.test(readFileSync(join(SRC, f), "utf8")));
    assert.deepEqual(loaders, ["features/staff/demo/index.ts"]);
  });

  it("no staff file uses patient demo fixtures, and no patient file uses the staff demo", () => {
    for (const f of files) {
      const src = readFileSync(join(SRC, f), "utf8");
      if (f.startsWith("features/staff/")) assert.doesNotMatch(src, /patients\/fixtures/, f);
      if (f.startsWith("features/patients/") || f.startsWith("app/patient")) assert.doesNotMatch(src, /staff\/demo/, f);
    }
  });

  it("approval routes exist only in the admin workspace", () => {
    assert.ok(files.includes("app/staff/admin/approvals/index.tsx"));
    assert.ok(files.includes("app/staff/admin/approvals/[id].tsx"));
    assert.ok(!files.some((f) => f.startsWith("app/staff/receptionist/approvals")));
  });
});

describe("booking requests in the Approval Center and My Requests (plan 36d)", () => {
  it("shows the patient and doctor from the booking, the requested time and whether it is still free", () => {
    const sub = ok(submitRequest(seed(), { kind: "book", patientId: "spat-4", doctorId: "sdoc-3", date: "2026-12-03", startTime: "16:00" }, RECEPTION, NOW));
    const v = toRequestView(sub.state, sub.request, ME, NOW);
    assert.equal(v.kind, "book");
    assert.equal(v.patient?.fullName, "Rahul Verma (Sample)");
    assert.equal(v.doctor?.fullName, "Dr Sana Qureshi (Sample)");
    assert.equal(v.original, null);
    assert.deepEqual(v.requested, { date: "2026-12-03", startTime: "16:00" });
    assert.equal(v.slotStillFree, true);
    assert.equal(approveQuestion(v, TODAY), "Book Rahul Verma (Sample) with Dr Sana Qureshi (Sample) on Tomorrow · 4:00 PM?");
    const done = ok(approve(sub.state, sub.request.id, ME, NOW));
    const after = toRequestView(done.state, req(done.state, sub.request.id), ME, NOW);
    assert.deepEqual(after.resultVisit, { date: "2026-12-03", startTime: "16:00", endTime: "16:30" });
    assert.equal(after.slotStillFree, null);
  });
});
