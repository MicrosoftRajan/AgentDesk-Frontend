/// <reference types="node" />
/* Doctor workspace after plan 39-fix: no AI approval workspace for doctors; sample notifications
(visit links only) and the real profile stay. Run with `npm test`. */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { seedDoctorDemo } from "../src/features/staff/demo/doctor-seed.ts";
import { SAMPLE_SELF_DOCTOR_ID as DOC } from "../src/features/staff/demo/ids.ts";
import { markAllRead, markRead, notificationsOf, unreadCount } from "../src/features/staff/demo/notification-rules.ts";
import { seedStaffDemo } from "../src/features/staff/demo/seed.ts";
import { createStaffDemoStore } from "../src/features/staff/demo/store.ts";
import { demoNav, navFor, staffNav } from "../src/features/staff/nav.ts";

/* Friday 2026-12-04, 10:40 in Asia/Kolkata. */
const NOW = new Date("2026-12-04T05:10:00Z");
const seed = () => seedDoctorDemo(NOW);
const DOCTOR_DIR = "src/features/staff/components/doctor";
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const read = (p: string) => readFileSync(p, "utf8");

describe("doctors have no AI approval workspace (39-fix)", () => {
  it("no AgentDesk AI / approvals / requests item in the doctor nav, with or without demo mode", () => {
    for (const withDemo of [false, true]) {
      const keys = navFor("doctor", withDemo).map((i) => i.key);
      for (const k of ["ai", "approvals", "requests"]) assert.ok(!keys.includes(k), `${k} (demo ${withDemo})`);
      assert.ok(navFor("doctor", withDemo).every((i) => !i.href.includes("/ai")));
    }
  });

  it("no doctor AI routes or screens remain", () => {
    assert.ok(!existsSync("src/app/staff/doctor/ai"));
    assert.ok(!existsSync(join(DOCTOR_DIR, "ai")));
    assert.ok(!existsSync("src/features/staff/lib/doctor-requests.ts"));
    assert.ok(!/aiRequest|\bai:/.test(read("src/features/staff/paths.ts").split("export const doctorPaths")[1]!));
  });

  it("doctor UI files use no approval components, decisions or front-desk stores", () => {
    // Plan 52: the sidebar's badges moved to useStaffNavBadges (shown by StaffShell's bar and navbar).
    const badges = "src/features/staff/hooks/useStaffNavBadges.ts";
    for (const f of [...walk(DOCTOR_DIR).filter((p) => p.endsWith(".tsx")), badges]) {
      const src = read(f);
      if (f === badges) {
        assert.ok(!/aiPending/.test(src), f);
        continue;
      }
      // Shared helpers (formatInstant, rescheduleSlots) are fine; approval screens and request views are not.
      assert.ok(!/components\/approvals|\.\.\/approvals\/|RequestList|ApprovalDetailScreen|HistoryList|toRequestView|filterRequests|approveQuestion|ownRequest/.test(src), `${f} uses approval UI`);
      assert.ok(!/\.(approve|reject|submit|submitBooking)\(/.test(src), `${f} calls a decision`);
      assert.ok(!/\bstaffDemo\(|useStaffDemoState|useActor\(/.test(src), `${f} uses front-desk demo state`);
    }
  });

  it("the doctor sample store has no requests or history", () => {
    const s = seed();
    assert.deepEqual([s.requests.length, s.history.length], [0, 0]);
  });

  it("the admin is still the only approver; receptionists still send requests", () => {
    assert.deepEqual(demoNav.admin.map((i) => [i.key, (i as { adminOnly?: boolean }).adminOnly]), [["approvals", true]]);
    assert.deepEqual(demoNav.receptionist.map((i) => i.key), ["requests"]);
    assert.ok(!navFor("receptionist", true).some((i) => i.key === "approvals"));
    assert.ok(staffNav.doctor.every((i) => !(i as { adminOnly?: boolean }).adminOnly));
    const front = seedStaffDemo(NOW);
    assert.ok(front.requests.length > 0, "the front-desk sample approval flow is unchanged");
  });
});

describe("doctor sample notifications (38f, 39-fix)", () => {
  it("link only to the sample doctor's existing visits and name the right patient", () => {
    const s = seed();
    const list = notificationsOf(s);
    assert.equal(list.length, 3);
    for (let i = 1; i < list.length; i++) assert.ok(list[i - 1]!.at >= list[i]!.at, "newest first");
    for (const n of list) {
      assert.equal(n.link?.kind, "visit", n.id);
      const v = s.visits.find((x) => x.id === n.link!.id);
      assert.ok(v && v.doctorId === DOC, n.id);
      const name = s.patients.find((p) => p.id === v.patientId)!.fullName;
      assert.ok(n.body.includes(name), `${n.id} should name ${name}`);
      assert.ok(!/admin|approv|request/i.test(`${n.title} ${n.body}`), n.id);
    }
  });

  it("mark one read, mark all read, unchanged state when nothing changes", () => {
    const s = seed();
    assert.equal(unreadCount(s), 1);
    const one = markRead(s, "dnote-1");
    assert.ok(one.ok);
    assert.equal(unreadCount(one.state), 0);
    assert.equal(unreadCount(s), 1, "input unchanged");
    assert.equal(markRead(s, "nope").ok, false);
    assert.equal(markAllRead(one.state).state, one.state);
  });

  it("the store marks read in memory and notifies subscribers", () => {
    const store = createStaffDemoStore({ now: () => NOW, seed: seedDoctorDemo });
    let calls = 0;
    store.subscribe(() => calls++);
    store.markAllNotificationsRead();
    assert.equal(unreadCount(store.getSnapshot()), 0);
    store.markAllNotificationsRead();
    assert.equal(calls, 1);
  });

  it("the notifications screen and overview card open only sample visits", () => {
    for (const f of ["notifications/DoctorNotificationsScreen.tsx", "SampleOverviewCards.tsx"]) {
      const src = read(join(DOCTOR_DIR, f));
      assert.match(src, /doctorPaths\.sampleVisit\(n\.link\.id\)/, f);
      assert.ok(!/request/i.test(src.replace(/\/\*[\s\S]*?\*\//g, "")), `${f} mentions requests`);
    }
  });
});

describe("safety and isolation (38f, 39-fix)", () => {
  it("no phone numbers in the Doctor sample data", () => {
    assert.ok(!/\+91|\b\d{10}\b|\b\d{5}\s\d{5}\b/.test(JSON.stringify(seed())));
    assert.ok(!/\bphone\s*:/i.test(read("src/features/staff/demo/doctor-seed.ts")), "no phone field");
  });

  it("the front-desk sample store has no doctor notifications or doctor", () => {
    const s = seedStaffDemo(NOW);
    assert.equal(s.notifications, undefined);
    assert.ok(!s.doctors.some((d) => d.id === DOC));
  });

  it("sample screens and cards are behind the literal demo guard", () => {
    const guard = '__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1"';
    for (const f of ["notifications/DoctorNotificationsScreen.tsx", "SampleOverviewCards.tsx"]) assert.ok(read(join(DOCTOR_DIR, f)).includes(guard), f);
  });

  it("doctor screens never import sample ids, so production bundles carry none", () => {
    for (const f of walk(DOCTOR_DIR)) assert.ok(!/demo\/ids|SAMPLE_SELF_DOCTOR_ID/.test(read(f)), f);
    for (const f of walk("src/features/staff/components/shell")) assert.ok(!/demo\/ids/.test(read(f)), f);
  });

  it("the profile screen is real data only and offers no edit or password change", () => {
    const src = read(join(DOCTOR_DIR, "profile/DoctorProfileScreen.tsx"));
    assert.match(src, /getOwnDoctor/);
    assert.ok(!/demo|Sample|doctorDemo/.test(src.replace(/\/\*[\s\S]*?\*\//g, "")));
    assert.ok(!/(PATCH|PUT|POST)\b|change-password|updateProfile/.test(src));
  });
});
