/// <reference types="node" />
/* Doctor workspace shell and routes (plan 38a). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { USER_ROLES, isAllowed, workspacePath } from "../src/shared/auth/roles.ts";
import { activeStaffItem, demoNav, NAV_GROUPS, navFor, phoneTabsFor, staffNav, staffPageTitle } from "../src/features/staff/nav.ts";

/* Keys that belong to the front desk or the admin. A doctor's nav must never contain one. */
const FRONT_DESK_KEYS = ["dashboard", "appointments-new", "patients-new", "doctors", "approvals", "requests"];

describe("doctor navigation (38a)", () => {
  it("lists only built screens: Overview (38a/b), Appointments (38c), Patients (38d), Schedule (38e), My requests (55c), Profile (38f)", () => {
    assert.deepEqual(
      staffNav.doctor.map((i) => [i.key, i.href]),
      [
        ["overview", "/staff/doctor"],
        ["appointments", "/staff/doctor/appointments"],
        ["patients", "/staff/doctor/patients"],
        ["schedule", "/staff/doctor/schedule"],
        ["myRequests", "/staff/doctor/requests"],
        ["profile", "/staff/doctor/profile"],
      ],
    );
    // Plan 38f: demo-only sample Notifications. Plan 39-fix: no AgentDesk AI item for doctors.
    assert.deepEqual(
      demoNav.doctor.map((i) => [i.key, i.href]),
      [["notifications", "/staff/doctor/notifications"]],
    );
  });

  it("keeps the phone tab bar at five items or fewer, and front-desk tabs unchanged (38f)", () => {
    for (const role of ["admin", "receptionist", "doctor"] as const) {
      for (const withDemo of [false, true]) assert.ok(phoneTabsFor(role, withDemo).length <= 5, `${role} ${withDemo}`);
    }
    assert.deepEqual(
      phoneTabsFor("doctor", true).map((i) => i.key),
      ["overview", "appointments", "patients", "schedule"],
    );
    for (const withDemo of [false, true]) assert.deepEqual(phoneTabsFor("receptionist", withDemo), navFor("receptionist", withDemo));
    // Plan 40: admin's Staff item is sidebar-only (reached from the profile menu on phones); plan 55c's Visit
    // changes is too. The other admin tabs are unchanged.
    for (const withDemo of [false, true]) {
      assert.deepEqual(phoneTabsFor("admin", withDemo), navFor("admin", withDemo).filter((i) => i.key !== "staff" && i.key !== "visitChanges"));
    }
  });

  it("never contains admin-only or front-desk items, with or without demo mode", () => {
    for (const withDemo of [false, true]) {
      for (const item of navFor("doctor", withDemo)) {
        assert.notEqual((item as { adminOnly?: boolean }).adminOnly, true);
        assert.ok(!FRONT_DESK_KEYS.includes(item.key), `unexpected key ${item.key}`);
        assert.ok(item.href === "/staff/doctor" || item.href.startsWith("/staff/doctor/"), item.href);
      }
    }
  });

  it("front-desk navs never link into the doctor workspace", () => {
    for (const role of ["admin", "receptionist"] as const) {
      for (const item of navFor(role, true)) assert.ok(!item.href.startsWith("/staff/doctor"), item.href);
    }
  });

  it("finds the active item and title", () => {
    assert.equal(activeStaffItem("doctor", "/staff/doctor/")?.key, "overview");
    assert.equal(staffPageTitle("doctor", "/staff/doctor"), "Overview");
    assert.equal(activeStaffItem("doctor", "/staff/doctor/appointments/abc")?.key, "appointments");
    assert.equal(staffPageTitle("doctor", "/staff/doctor/appointments/sample/visit-101"), "Appointments");
    assert.equal(staffPageTitle("doctor", "/staff/doctor/patients/sample/abc"), "Patients");
    assert.equal(staffPageTitle("doctor", "/staff/doctor/notifications", true), "Notifications");
    assert.equal(staffPageTitle("doctor", "/staff/doctor/profile"), "Profile");
    assert.ok(NAV_GROUPS.doctor.every((g) => g.label === ""));
  });

  it("the doctor workspace admits only doctors, and doctors land there", () => {
    assert.deepEqual(
      USER_ROLES.filter((r) => isAllowed(["doctor"], r)),
      ["doctor"],
    );
    assert.equal(workspacePath("doctor"), "/staff/doctor");
  });
});
