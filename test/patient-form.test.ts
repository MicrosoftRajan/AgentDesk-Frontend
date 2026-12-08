/// <reference types="node" />
/* Patient details form helpers (plan 28). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { PatientDetails } from "../src/features/patients/api/profile.ts";
import {
  changedFields,
  initialValues,
  mapServerErrors,
  normalizePhone,
  splitPhone,
  toIsoDate,
  toPatientDetails,
  validatePatientForm,
  valuesFromPatient,
  type PatientFormValues,
} from "../src/features/patients/lib/patient-form.ts";

const TODAY = "2026-12-02";
const valid: PatientFormValues = {
  fullName: "Test Person",
  phoneCode: "+91",
  phoneNumber: "98123 45678",
  day: "5",
  month: "3",
  year: "1990",
  gender: "female",
  email: "",
  address: "",
};

describe("phone", () => {
  it("joins the code and number into the server's format", () => {
    assert.equal(normalizePhone("+91", "98123 45678"), "+919812345678");
    assert.equal(normalizePhone("91", "098123-45678"), "+919812345678");
    assert.equal(normalizePhone(" +1 ", "(415) 555-0100"), "+14155550100");
  });

  it("splits a stored number back for editing", () => {
    assert.deepEqual(splitPhone("+919812345678"), { phoneCode: "+91", phoneNumber: "9812345678" });
  });
});

describe("date of birth", () => {
  it("accepts real dates and rejects impossible ones", () => {
    assert.equal(toIsoDate("5", "3", "1990"), "1990-03-05");
    assert.equal(toIsoDate("29", "2", "2024"), "2024-02-29");
    assert.equal(toIsoDate("29", "2", "2023"), null);
    assert.equal(toIsoDate("31", "2", "2000"), null);
    assert.equal(toIsoDate("1", "13", "2000"), null);
    assert.equal(toIsoDate("1", "1", "90"), null);
    assert.equal(toIsoDate("x", "1", "1990"), null);
  });

  it("checks the range against the clinic date", () => {
    assert.equal(validatePatientForm({ ...valid, day: "2", month: "12", year: "2026" }, TODAY).dateOfBirth, undefined);
    assert.match(validatePatientForm({ ...valid, day: "3", month: "12", year: "2026" }, TODAY).dateOfBirth ?? "", /future/);
    assert.match(validatePatientForm({ ...valid, year: "1899" }, TODAY).dateOfBirth ?? "", /year/);
  });
});

describe("form validation", () => {
  it("passes a complete form", () => {
    assert.deepEqual(validatePatientForm(valid, TODAY), {});
  });

  it("names every missing or invalid field", () => {
    const errors = validatePatientForm(
      { ...valid, fullName: " ", phoneNumber: "12", day: "", month: "", year: "", gender: null, email: "nope" },
      TODAY,
    );
    assert.deepEqual(Object.keys(errors).sort(), ["dateOfBirth", "email", "fullName", "gender", "phone"]);
  });

  it("builds the API body with optional fields as null", () => {
    assert.deepEqual(toPatientDetails({ ...valid, email: " A@B.COM ", address: "  " }), {
      fullName: "Test Person",
      phone: "+919812345678",
      dateOfBirth: "1990-03-05",
      gender: "female",
      email: "a@b.com",
      address: null,
    });
  });

  it("prefills from the account", () => {
    const v = initialValues({ fullName: "Asha", email: "a@b.com", phone: "+919812345678" });
    assert.equal(v.phoneNumber, "9812345678");
    assert.equal(v.gender, null);
  });
});

describe("edit", () => {
  const saved: PatientDetails = {
    fullName: "Test Person",
    phone: "+919812345678",
    dateOfBirth: "1990-03-05",
    gender: "female",
    email: "a@b.com",
    address: "12 Street",
  };

  it("round-trips a saved record through the form unchanged", () => {
    assert.deepEqual(changedFields(saved, toPatientDetails(valuesFromPatient(saved))), {});
  });

  it("sends only changed fields, and null for a cleared optional field", () => {
    const next = toPatientDetails({ ...valuesFromPatient(saved), address: "", phoneNumber: "9000000000" });
    assert.deepEqual(changedFields(saved, next), { phone: "+919000000000", address: null });
  });
});

describe("server errors", () => {
  it("maps validation paths to fields and ignores unknown ones", () => {
    const errors = mapServerErrors([{ path: "body.phone" }, { path: "dateOfBirth" }, { path: "body.role" }]);
    assert.deepEqual(Object.keys(errors).sort(), ["dateOfBirth", "phone"]);
  });
});
