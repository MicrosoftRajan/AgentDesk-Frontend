/// <reference types="node" />
/* Staff patient screens (plan 35c). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ageLabel, ageOn, samePhone, searchTerm, toStaffPatient } from "../src/features/staff/lib/patients.ts";

describe("staff patient record", () => {
  it("drops medical notes and any unknown field from the server's record", () => {
    const raw = {
      id: "p1",
      fullName: "Asha Rao",
      phone: "+919812345678",
      email: null,
      dateOfBirth: "1990-05-01",
      gender: "female" as const,
      address: null,
      hasLogin: false,
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-01T10:00:00.000Z",
      medicalNotes: "Allergic to penicillin",
      profileId: "secret",
    };
    const view = toStaffPatient(raw);
    assert.equal("medicalNotes" in view, false);
    assert.equal("profileId" in view, false);
    assert.equal(JSON.stringify(view).includes("penicillin"), false);
    assert.deepEqual(Object.keys(view).sort(), [
      "address",
      "createdAt",
      "dateOfBirth",
      "email",
      "fullName",
      "gender",
      "hasLogin",
      "id",
      "phone",
    ]);
  });
});

describe("age", () => {
  it("counts whole years, turning over on the birthday", () => {
    assert.equal(ageOn("1990-12-03", "2026-12-02"), 35);
    assert.equal(ageOn("1990-12-03", "2026-12-03"), 36);
    assert.equal(ageOn("2026-12-01", "2026-12-03"), 0);
    assert.equal(ageLabel("2025-12-03", "2026-12-03"), "1 yr");
    assert.equal(ageLabel("2000-02-29", "2026-03-01"), "26 yrs");
  });
});

describe("duplicate phone warning", () => {
  it("keeps exact phone matches only (the search matches prefixes)", () => {
    const results = [
      { id: "a", phone: "+919812345678" },
      { id: "b", phone: "+9198123456789" },
      { id: "c", phone: "+919812345678" },
    ];
    assert.deepEqual(
      samePhone(results, "+919812345678").map((r) => r.id),
      ["a", "c"],
    );
    assert.deepEqual(samePhone(results, "+911111111111"), []);
  });
});

describe("directory search", () => {
  it("sends nothing below 2 characters and trims the rest", () => {
    assert.equal(searchTerm(""), undefined);
    assert.equal(searchTerm(" a "), undefined);
    assert.equal(searchTerm("  ra "), "ra");
    assert.equal(searchTerm("x".repeat(150))?.length, 100);
  });
});
