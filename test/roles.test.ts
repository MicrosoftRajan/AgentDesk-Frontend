/// <reference types="node" />
/* Role rules the app uses for sign-up and workspace routing. Run with `npm test` (Node's
built-in test runner; Node strips the TypeScript types). */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isAllowed,
  isPublicSignupRole,
  isUserRole,
  restrictedRoleMessage,
  STAFF_ROLES,
  USER_ROLES,
  workspacePath,
} from "../src/shared/auth/roles.ts";

describe("roles", () => {
  it("knows exactly the four roles, in the sign-up order", () => {
    assert.deepEqual([...USER_ROLES], ["admin", "receptionist", "doctor", "patient"]);
    for (const bad of ["staff", "ADMIN", "", null, undefined, 1, { role: "admin" }]) assert.equal(isUserRole(bad), false, String(bad));
  });

  it("maps each role to its own dashboard", () => {
    assert.equal(workspacePath("admin"), "/staff/admin");
    assert.equal(workspacePath("receptionist"), "/staff/receptionist");
    assert.equal(workspacePath("doctor"), "/staff/doctor");
    assert.equal(workspacePath("patient"), "/patient");
  });

  it("lets only staff roles into the Staff Workspace", () => {
    assert.equal(isAllowed(STAFF_ROLES, "admin"), true);
    assert.equal(isAllowed(STAFF_ROLES, "receptionist"), true);
    assert.equal(isAllowed(STAFF_ROLES, "doctor"), true);
    assert.equal(isAllowed(STAFF_ROLES, "patient"), false);
  });

  it("opens each dashboard for its own role only", () => {
    for (const dashboard of USER_ROLES) {
      for (const role of USER_ROLES) {
        assert.equal(isAllowed([dashboard], role), dashboard === role, `${role} on ${dashboard}`);
      }
    }
    // Doctor and receptionist cannot open admin-only screens.
    assert.equal(isAllowed(["admin"], "doctor"), false);
    assert.equal(isAllowed(["admin"], "receptionist"), false);
  });

  it("never lets an unknown role in", () => {
    for (const role of ["staff", "superuser", "", undefined]) {
      assert.equal(isAllowed(USER_ROLES, role), false, String(role));
    }
  });

  it("allows public sign-up only as a patient, and explains the others", () => {
    assert.equal(isPublicSignupRole("patient"), true);
    assert.equal(restrictedRoleMessage("patient"), null);
    for (const role of ["admin", "receptionist", "doctor"] as const) {
      assert.equal(isPublicSignupRole(role), false, role);
      assert.match(restrictedRoleMessage(role) ?? "", /administrator/, role);
    }
    assert.match(restrictedRoleMessage("doctor") ?? "", /invitation/);
  });
});
