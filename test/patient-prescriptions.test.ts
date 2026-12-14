/// <reference types="node" />
/* Plan 48d: the patient's prescriptions (Prescriptions screen and the visit page section). Run with `npm test`. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { medicineLines, NO_MEDICINES, savedLabel, showsPrescription, type PatientVisitStatus } from "../src/features/patients/lib/prescriptions.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
/* Source without comments, so a rule written in a comment never counts as code. */
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const API = "src/features/patients/api/prescriptions.ts";
const HOOKS = "src/features/patients/hooks/usePrescriptions.ts";
const LIB = "src/features/patients/lib/prescriptions.ts";
const CARD = "src/features/patients/components/prescriptions/PrescriptionCard.tsx";
const SCREEN = "src/features/patients/components/prescriptions/PrescriptionsScreen.tsx";
const ROUTE = "src/app/patient/prescriptions.tsx";
const DETAILS = "src/features/appointments/components/AppointmentDetailsScreen.tsx";

function filesUnder(dir: string): string[] {
  const root = new URL(`../${dir}`, import.meta.url).pathname;
  return readdirSync(root).flatMap((name) => {
    const full = join(root, name);
    return statSync(full).isDirectory() ? filesUnder(join(dir, name)) : [join(dir, name)];
  });
}

describe("patient prescriptions: pure helpers", () => {
  it("asks for a prescription only once the consultation has started", () => {
    const all: PatientVisitStatus[] = ["scheduled", "in_consultation", "completed", "cancelled", "no_show", "rescheduled"];
    assert.deepEqual(all.filter(showsPrescription), ["in_consultation", "completed"]);
  });

  it("formats a medicine with every detail, skipping missing instructions", () => {
    assert.deepEqual(
      medicineLines({ medicine: "Paracetamol", dose: "500 mg", frequency: "Twice a day", duration: "5 days", instructions: "After food" }),
      { title: "Paracetamol · 500 mg", detail: "Twice a day · 5 days · After food" },
    );
    assert.deepEqual(
      medicineLines({ medicine: "Cetirizine", dose: "10 mg", frequency: "At night", duration: "3 days", instructions: null }),
      { title: "Cetirizine · 10 mg", detail: "At night · 3 days" },
    );
  });

  it("labels the saved time in clinic time", () => {
    // 05:12 UTC is 10:42 AM in India.
    assert.equal(savedLabel("2026-12-06T05:12:00.000Z", "2026-12-06"), "Saved Today · 10:42 AM");
    assert.equal(savedLabel("2026-12-05T05:12:00.000Z", "2026-12-06"), "Saved Yesterday · 10:42 AM");
  });

  it("has a plain empty-medicines line, shown by the card", () => {
    assert.equal(NO_MEDICINES, "No medicines prescribed at this visit.");
    assert.match(code(CARD), /NO_MEDICINES/);
  });
});

describe("patient prescriptions: API and privacy", () => {
  it("reads only the two patient endpoints and never writes", () => {
    const src = code(API);
    assert.match(src, /`\/api\/v1\/prescriptions\/mine\$\{query\(/);
    assert.match(src, /`\/api\/v1\/prescriptions\/appointments\/\$\{encodeURIComponent\(appointmentId\)\}`/);
    assert.doesNotMatch(src, /method:/);
    assert.doesNotMatch(src, /\/patients\//);
  });

  it("never names medical notes, contact details or the doctor's edit flag", () => {
    for (const file of [API, HOOKS, LIB, CARD, SCREEN]) {
      assert.doesNotMatch(code(file), /medicalNotes|medical_notes|phone|canEdit/i, file);
    }
  });

  it("stores nothing on the device", () => {
    for (const file of [API, HOOKS, LIB, CARD, SCREEN]) {
      assert.doesNotMatch(code(file), /AsyncStorage|SecureStore|localStorage|sessionStorage/, file);
    }
  });

  it("the patient feature never imports the staff feature", () => {
    for (const file of filesUnder("src/features/patients")) {
      assert.doesNotMatch(read(file), /features\/staff|from "\.\.\/\.\.\/staff|from "\.\.\/staff/, file);
    }
  });
});

describe("patient prescriptions: live refresh", () => {
  it("the list refetches on prescriptions.changed, visit changes and reconnect", () => {
    const src = code(HOOKS);
    assert.match(src, /useRemoteData\(load, \{ live: true \}\)/);
    assert.match(src, /useLiveEvent\("prescriptions\.changed", remote\.refresh\)/);
  });

  it("the visit section refetches only for its own visit, and on reconnect", () => {
    const src = code(HOOKS);
    assert.match(src, /if \(e\.appointmentId === appointmentId\) refresh\(\)/);
    assert.match(src, /useLiveEvent\("connected", refresh\)/);
  });
});

describe("patient prescriptions: screens", () => {
  it("the route keeps the demo branch and no longer shows the pending screen", () => {
    const src = code(ROUTE);
    assert.match(src, /useDemoData\("prescriptions"\)/);
    assert.match(src, /<DemoPrescriptionsScreen items=\{demo\} \/>/);
    assert.match(src, /<PrescriptionsScreen \/>/);
    assert.doesNotMatch(src, /PendingScreen|isn't available yet/);
  });

  it("the screen has loading, error with retry, and empty states", () => {
    const src = code(SCREEN);
    assert.match(src, /list\.status === "loading"/);
    assert.match(src, /<SectionError error=\{list\.error\} onRetry=\{list\.reload\} \/>/);
    assert.match(src, /title="No prescriptions yet"/);
  });

  it("the card shows the doctor's name, specialization and visit date", () => {
    const src = code(CARD);
    assert.match(src, /p\.doctor\.fullName/);
    assert.match(src, /p\.doctor\.specialization/);
    assert.match(src, /formatVisit\(p\.visit\.date, p\.visit\.startTime, today\)/);
  });

  it("the visit page shows the section only after the consultation starts, and never in demo mode", () => {
    const src = code(DETAILS);
    assert.match(src, /\{showsPrescription\(a\.status\) && !\(__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\) \? \(\s*<VisitPrescription appointmentId=\{a\.id\} today=\{today\} \/>\s*\) : null\}/);
    assert.match(src, /<SectionError error=\{prescription\.error\} onRetry=\{prescription\.reload\} \/>/);
    // Plan 77: JSX text writes the apostrophe as &apos; (lint); the page shows the same "'".
    assert.match(src, /Your doctor hasn(?:'|&apos;)t saved a prescription for this visit\./);
  });
});
