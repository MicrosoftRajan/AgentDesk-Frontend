/// <reference types="node" />
/* Responsive navigation chrome (plan 52). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { layoutFor, navChromeFor } from "../src/features/patients/lib/layout.ts";
import { patientNav, patientOverflow, patientTabs } from "../src/features/patients/nav.ts";
import { navFor, overflowFor, phoneTabsFor } from "../src/features/staff/nav.ts";

const ROLES = ["admin", "receptionist", "doctor"] as const;

describe("navChromeFor (52)", () => {
  it("web: bottom tabs below 768, floating bar 768–1023, pill from 1024", () => {
    const web = (width: number) => navChromeFor({ width, platform: "web", tablet: false });
    assert.equal(web(390), "bottom");
    assert.equal(web(767), "bottom");
    assert.equal(web(768), "floating");
    assert.equal(web(1023), "floating");
    assert.equal(web(1024), "pill");
    assert.equal(web(1440), "pill");
  });

  it("native phones always keep the bottom tabs", () => {
    for (const width of [360, 390, 430, 800, 1100]) {
      assert.equal(navChromeFor({ width, platform: "native", tablet: false }), "bottom");
    }
  });

  it("native tablets always get the floating bar, even at desktop widths", () => {
    for (const width of [768, 834, 1024, 1366]) {
      assert.equal(navChromeFor({ width, platform: "native", tablet: true }), "floating");
    }
  });

  it("leaves layoutFor (per-screen phone padding) unchanged", () => {
    assert.equal(layoutFor(390).nav, "tabs");
    assert.equal(layoutFor(834).nav, "rail");
    assert.equal(layoutFor(1440).nav, "sidebar");
  });
});

describe("More menu items (52)", () => {
  it("patient: tabs plus overflow cover every nav item exactly once", () => {
    assert.deepEqual(
      [...patientTabs, ...patientOverflow].map((i) => i.key).sort(),
      patientNav.map((i) => i.key).sort(),
    );
    assert.deepEqual(
      patientOverflow.map((i) => i.key),
      ["records", "prescriptions", "payments", "notifications", "settings"],
    );
  });

  it("staff: phone tabs plus overflow equal navFor, for every role, with and without demo", () => {
    for (const role of ROLES) {
      for (const withDemo of [false, true]) {
        const keys = [...phoneTabsFor(role, withDemo), ...overflowFor(role, withDemo)].map((i) => i.key).sort();
        assert.deepEqual(keys, navFor(role, withDemo).map((i) => i.key).sort(), `${role} ${withDemo}`);
      }
    }
  });

  it("admin overflow is Staff and Visit changes; receptionist has none; doctor gets My requests and Profile (+ sample Notifications)", () => {
    for (const withDemo of [false, true]) {
      // Plan 55c: Visit changes (admin) and My requests (doctor) are sidebar / More items, never phone tabs.
      assert.deepEqual(overflowFor("admin", withDemo).map((i) => i.key), ["staff", "visitChanges"]);
      assert.deepEqual(overflowFor("receptionist", withDemo), []);
    }
    assert.deepEqual(overflowFor("doctor").map((i) => i.key), ["myRequests", "profile"]);
    assert.deepEqual(overflowFor("doctor", true).map((i) => i.key), ["myRequests", "profile", "notifications"]);
  });

  it("never puts an admin-only item in a receptionist or doctor menu", () => {
    for (const role of ["receptionist", "doctor"] as const) {
      for (const withDemo of [false, true]) {
        assert.ok(overflowFor(role, withDemo).every((i) => !i.adminOnly), `${role} ${withDemo}`);
      }
    }
  });
});
