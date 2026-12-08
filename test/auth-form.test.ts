/// <reference types="node" />
/* Sign-in and sign-up form rules (plan 30). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { hasErrors, mapAuthServerErrors, validateSignIn, validateSignUp } from "../src/features/auth/lib/auth-form.ts";

const good = { fullName: "Asha Rao", email: "asha@example.com", password: "longenough", confirm: "longenough", agreed: true };

describe("validateSignIn", () => {
  it("requires both fields", () => {
    const errors = validateSignIn({ email: "", password: "" });
    assert.ok(errors.email);
    assert.ok(errors.password);
  });

  it("rejects a malformed email and accepts a good pair", () => {
    assert.ok(validateSignIn({ email: "not-an-email", password: "x" }).email);
    assert.equal(hasErrors(validateSignIn({ email: " asha@example.com ", password: "x" })), false);
  });
});

describe("validateSignUp", () => {
  it("accepts a valid form", () => {
    assert.deepEqual(validateSignUp(good), {});
  });

  it("marks every required field on an empty form", () => {
    const errors = validateSignUp({ fullName: " ", email: "", password: "", confirm: "", agreed: false });
    assert.deepEqual(Object.keys(errors).sort(), ["agreed", "confirm", "email", "fullName", "password"]);
  });

  it("mirrors the server password rules", () => {
    assert.match(validateSignUp({ ...good, password: "short", confirm: "short" }).password ?? "", /at least 8/);
    assert.match(validateSignUp({ ...good, password: "        ", confirm: "        " }).password ?? "", /only spaces/);
    assert.ok(validateSignUp({ ...good, password: "a".repeat(129), confirm: "a".repeat(129) }).password);
    assert.equal(validateSignUp({ ...good, password: "a".repeat(128), confirm: "a".repeat(128) }).password, undefined);
  });

  it("flags a confirm mismatch on the confirm field only", () => {
    const errors = validateSignUp({ ...good, confirm: "different1" });
    assert.deepEqual(Object.keys(errors), ["confirm"]);
  });

  it("mirrors the server name rules", () => {
    assert.ok(validateSignUp({ ...good, fullName: "a".repeat(101) }).fullName);
    assert.ok(validateSignUp({ ...good, fullName: "Asha\u0007" }).fullName);
  });
});

describe("mapAuthServerErrors", () => {
  it("maps server paths to fields and ignores unknown ones", () => {
    const errors = mapAuthServerErrors([{ path: "body.email" }, { path: "confirmPassword" }, { path: "body.role" }]);
    assert.deepEqual(Object.keys(errors).sort(), ["confirm", "email"]);
  });
});
