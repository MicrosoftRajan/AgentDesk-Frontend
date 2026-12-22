/// <reference types="node" />
/* Staff accounts (plan 40): form rules mirror the server, the request body, role-change rules,
refusal messages, navigation (admin only, not a phone tab), paths, the set-password screen's
rules, and static checks that the screens use only the real API with nothing stored or logged. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { isResetToken, validateResetPassword } from "../src/features/auth/lib/auth-form.ts";
import {
  BLANK_STAFF_FORM,
  fieldForPath,
  disableWarning,
  roleChange,
  staffErrorMessage,
  staffStatus,
  toCreateBody,
  validateStaffForm,
  type StaffFormValues,
} from "../src/features/staff/lib/team.ts";
import { activeStaffItem, navFor, phoneTabsFor, staffPageTitle } from "../src/features/staff/nav.ts";
import { staffPaths } from "../src/features/staff/paths.ts";

const SRC = join(import.meta.dirname, "../src");
const read = (f: string) => readFileSync(join(SRC, f), "utf8");

const receptionist: StaffFormValues = { ...BLANK_STAFF_FORM, fullName: " Neha Sharma ", email: " Neha@Clinic.COM ", role: "receptionist" };
const doctor: StaffFormValues = {
  ...BLANK_STAFF_FORM,
  fullName: "Dr Arjun Mehta",
  email: "arjun@clinic.com",
  phone: "+919812345678",
  role: "doctor",
  specialization: " Dermatology ",
  qualification: "MBBS, MD",
  experienceYears: "9",
  consultationFee: "700.50",
};

describe("staff form (plan 40)", () => {
  it("accepts a receptionist and a doctor", () => {
    assert.deepEqual(validateStaffForm(receptionist), {});
    assert.deepEqual(validateStaffForm(doctor), {});
  });

  it("asks for the name, a valid email and a role", () => {
    const e = validateStaffForm(BLANK_STAFF_FORM);
    assert.ok(e.fullName && e.email && e.role);
    assert.ok(validateStaffForm({ ...receptionist, email: "neha@clinic" }).email);
    assert.ok(validateStaffForm({ ...receptionist, fullName: "x".repeat(101) }).fullName);
  });

  it("checks the phone only when given, in international format", () => {
    assert.equal(validateStaffForm({ ...receptionist, phone: "" }).phone, undefined);
    assert.ok(validateStaffForm({ ...receptionist, phone: "9812345678" }).phone);
    assert.equal(validateStaffForm({ ...receptionist, phone: "+919812345678" }).phone, undefined);
  });

  it("needs doctor details only for a doctor, with the server's limits", () => {
    assert.deepEqual(Object.keys(validateStaffForm({ ...doctor, specialization: "", qualification: "", experienceYears: "", consultationFee: "" })).sort(), [
      "consultationFee",
      "experienceYears",
      "qualification",
      "specialization",
    ]);
    for (const fee of ["0", "-5", "10.555", "abc", "123456789"]) assert.ok(validateStaffForm({ ...doctor, consultationFee: fee }).consultationFee, fee);
    for (const years of ["81", "2.5", "-1"]) assert.ok(validateStaffForm({ ...doctor, experienceYears: years }).experienceYears, years);
    assert.deepEqual(validateStaffForm({ ...receptionist, consultationFee: "abc" }), {}, "ignored for non-doctors");
  });

  it("builds the request body: trimmed, lower-cased email, no empty phone, doctor details only for doctors", () => {
    assert.deepEqual(toCreateBody(receptionist), { fullName: "Neha Sharma", email: "neha@clinic.com", role: "receptionist" });
    assert.deepEqual(toCreateBody({ ...receptionist, specialization: "left over" }).doctor, undefined);
    assert.deepEqual(toCreateBody(doctor), {
      fullName: "Dr Arjun Mehta",
      email: "arjun@clinic.com",
      phone: "+919812345678",
      role: "doctor",
      doctor: { specialization: "Dermatology", qualification: "MBBS, MD", experienceYears: 9, consultationFee: 700.5 },
    });
  });

  it("maps server field paths to form fields", () => {
    assert.equal(fieldForPath("body.email"), "email");
    assert.equal(fieldForPath("body.doctor.consultationFee"), "consultationFee");
    assert.equal(fieldForPath("body.password"), undefined);
  });
});

describe("staff rules shown in the app (plan 40)", () => {
  const me = { id: "me" };
  it("allows only admin ↔ receptionist, and never your own role", () => {
    assert.deepEqual(roleChange({ id: "a", role: "receptionist" }, me), { allowed: true, to: "admin" });
    assert.deepEqual(roleChange({ id: "a", role: "admin" }, me), { allowed: true, to: "receptionist" });
    assert.equal(roleChange({ id: "me", role: "admin" }, me).allowed, false);
    assert.equal(roleChange({ id: "d", role: "doctor" }, me).allowed, false);
  });

  it("explains every server refusal in plain words", () => {
    for (const code of ["EMAIL_TAKEN", "PHONE_TAKEN", "SELF_ROLE_CHANGE", "LAST_ADMIN", "ROLE_CHANGE_NOT_ALLOWED", "INVITE_NOT_PENDING", "SELF_DISABLE", "ACCOUNT_DISABLED", "STAFF_NOT_FOUND", "AUTH_INSUFFICIENT_ROLE"]) {
      assert.notEqual(staffErrorMessage(code, "fallback"), "fallback", code);
    }
    assert.equal(staffErrorMessage("SOMETHING_ELSE", "fallback"), "fallback");
  });

  it("labels invitation status", () => {
    assert.deepEqual(staffStatus({ invitePending: true }), { label: "Invite sent", tone: "warning" });
    assert.deepEqual(staffStatus({ invitePending: false }), { label: "Active", tone: "success" });
    assert.deepEqual(staffStatus({ invitePending: true, disabled: true }), { label: "Disabled", tone: "neutral" });
  });

  it("says what disabling does, and how many of a doctor's visits need moving (plan 82)", () => {
    assert.doesNotMatch(disableWarning({ doctorId: null, upcomingVisits: 0 }), /visit/);
    assert.match(disableWarning({ doctorId: "d", upcomingVisits: 0 }), /no upcoming visits/);
    assert.match(disableWarning({ doctorId: "d", upcomingVisits: 1 }), /1 upcoming visit stays/);
    assert.match(disableWarning({ doctorId: "d", upcomingVisits: 3 }), /3 upcoming visits stay/);
  });
});

describe("staff navigation and paths (plan 40)", () => {
  it("admins get Staff in the sidebar, not as a phone tab; receptionists and doctors never do", () => {
    const item = navFor("admin").find((i) => i.key === "staff");
    assert.equal(item?.href, "/staff/admin/staff");
    assert.equal((item as { adminOnly?: boolean }).adminOnly, true);
    assert.ok(!phoneTabsFor("admin").some((i) => i.key === "staff"));
    assert.ok(phoneTabsFor("admin", true).length <= 5, "at most five phone tabs, even in demo mode");
    for (const role of ["receptionist", "doctor"] as const) {
      for (const withDemo of [false, true]) assert.ok(!navFor(role, withDemo).some((i) => i.href.includes("/staff/admin/staff") || i.key === "staff"));
    }
  });

  it("finds the active item and title on every Staff page", () => {
    for (const path of ["/staff/admin/staff", "/staff/admin/staff/new", "/staff/admin/staff/abc"]) {
      assert.equal(activeStaffItem("admin", path)?.key, "staff", path);
      assert.equal(staffPageTitle("admin", path), "Staff");
    }
  });

  it("puts only the id in the URL", () => {
    assert.equal(staffPaths.team, "/staff/admin/staff");
    assert.equal(staffPaths.addTeamMember, "/staff/admin/staff/new");
    assert.equal(staffPaths.teamMember("a/b c"), "/staff/admin/staff/a%2Fb%20c");
  });

  it("phones reach Staff from the profile menu, for admins only", () => {
    const menu = read("features/staff/components/shell/StaffProfileMenu.tsx");
    assert.match(menu, /user\.role === "admin" \? \([\s\S]*label="Staff"[\s\S]*staffPaths\.team/);
  });

  it("route files exist for the list, add and detail screens", () => {
    assert.deepEqual(readdirSync(join(SRC, "app/staff/admin/staff")).sort(), ["[id].tsx", "index.tsx", "new.tsx"]);
    assert.ok(readdirSync(join(SRC, "app")).includes("reset-password.tsx"));
  });
});

describe("set-password screen (plan 40)", () => {
  it("uses the server's password rules", () => {
    assert.deepEqual(validateResetPassword({ password: "long-enough-pw", confirm: "long-enough-pw" }), {});
    assert.ok(validateResetPassword({ password: "short", confirm: "short" }).password);
    assert.ok(validateResetPassword({ password: "        ", confirm: "        " }).password);
    assert.ok(validateResetPassword({ password: "long-enough-pw", confirm: "different-pw" }).confirm);
  });

  it("sends only well-formed tokens", () => {
    assert.ok(isResetToken("A".repeat(43)));
    for (const bad of [undefined, "", "short", "has spaces in it and is long enough....", "x".repeat(129), ["a".repeat(43)]]) {
      assert.equal(isResetToken(bad), false, String(bad));
    }
  });
});

describe("staff screens isolation (plan 40)", () => {
  const files = [
    "features/staff/api/staff.ts",
    "features/staff/lib/team.ts",
    "features/staff/hooks/useStaffTeam.ts",
    "features/staff/components/team/StaffListScreen.tsx",
    "features/staff/components/team/AddStaffScreen.tsx",
    "features/staff/components/team/StaffMemberScreen.tsx",
    "features/auth/ResetPasswordScreen.tsx",
  ];

  it("real API only: no fixtures, demo data, device storage or logging", () => {
    for (const f of files) {
      const src = read(f);
      assert.doesNotMatch(src, /fixtures|demo\/|EXPO_PUBLIC_DEMO_DATA/, `${f}: sample data`);
      assert.doesNotMatch(src, /AsyncStorage|SecureStore|localStorage|sessionStorage|MMKV/, `${f}: device storage`);
      assert.doesNotMatch(src, /console\./, `${f}: logging`);
    }
  });

  it("talks only to /api/v1/staff through the signed-in client; the admin never sets a password", () => {
    const api = read("features/staff/api/staff.ts");
    assert.deepEqual([...new Set([...api.matchAll(/`?"?(\/api\/v1\/[a-z-]+)/g)].map((m) => m[1]))], ["/api/v1/staff"]);
    assert.match(api, /authedRequest/);
    const form = read("features/staff/components/team/AddStaffScreen.tsx");
    assert.doesNotMatch(form, /\bsecure\b|label="[^"]*password/i, "no password field on the add-staff form");
    // toCreateBody's exact outputs above show no password field is ever sent.
  });
});
