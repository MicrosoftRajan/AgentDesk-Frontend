/// <reference types="node" />
/* Plan 48c: the doctor's consultation (Medical record and Prescription cards). Run with `npm test`. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { saveSamplePrescription, setSampleVisitStatus } from "../src/features/staff/demo/consultation-rules.ts";
import { SAMPLE_SELF_DOCTOR_ID } from "../src/features/staff/demo/ids.ts";
import type { SampleVisit, StaffDemoState } from "../src/features/staff/demo/types.ts";
import { toConsultationPatient } from "../src/features/staff/lib/consultation-patient.ts";
import {
  consultationPhase,
  DRAFT_LABEL,
  draftDirty,
  emptyRow,
  hasErrors,
  isDirty,
  notesDirty,
  savedAtLabel,
  toDraft,
  toPayload,
  validateDraft,
  type DraftRow,
  type Medicine,
} from "../src/features/staff/lib/prescriptions.ts";
import { guardedNavigate, hasLeaveGuard, setLeaveGuard } from "../src/shared/lib/leave-guard.ts";
import { parseEvent } from "../src/shared/live/protocol.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
/** The source without comments, so a comment saying "notes are dropped" doesn't count as using them. */
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const PARA: Medicine = { medicine: "Paracetamol", dose: "500 mg", frequency: "Twice a day", duration: "5 days", instructions: "After food" };
const CETI: Medicine = { medicine: "Cetirizine", dose: "10 mg", frequency: "At night", duration: "3 days", instructions: null };
const row = (m: Partial<DraftRow>): DraftRow => ({ ...emptyRow(), ...m });

describe("prescription drafts (48c)", () => {
  it("starts from the saved list, or one empty row when nothing is saved", () => {
    assert.equal(toDraft(null).length, 1);
    assert.equal(toDraft([]).length, 1);
    const rows = toDraft([PARA, CETI]);
    assert.deepEqual(rows.map(({ key: _k, ...r }) => r), [{ ...PARA }, { ...CETI, instructions: "" }]);
    assert.equal(new Set(rows.map((r) => r.key)).size, 2, "unique local keys");
  });

  it("saves trimmed values, skips blank rows, and sends blank instructions as null", () => {
    const rows = [row({ medicine: "  Paracetamol ", dose: "500 mg", frequency: "Twice a day", duration: "5 days", instructions: " After food " }), emptyRow(), row({ ...CETI, instructions: "   " })];
    assert.deepEqual(toPayload(rows), [PARA, CETI]);
    assert.ok(toPayload(rows).every((m) => !("key" in m)), "the local key is never sent");
  });

  it("is a draft only when it would save something different", () => {
    assert.equal(isDirty(null, [PARA]), false, "showing what is saved");
    assert.equal(isDirty(toDraft([PARA]), [PARA]), false, "untouched copy");
    assert.equal(isDirty([...toDraft([PARA]), emptyRow()], [PARA]), false, "an extra blank row is not a change");
    assert.equal(isDirty(toDraft([{ ...PARA, dose: "650 mg" }]), [PARA]), true);
    assert.equal(isDirty(toDraft(null), null), false);
    assert.equal(isDirty([row({ ...CETI, instructions: "" })], null), true, "first medicine on an unsaved prescription");
    assert.equal(isDirty([emptyRow()], [PARA]), true, "removing every medicine is a change (saves an empty list)");
    assert.equal(draftDirty(null), false);
    assert.equal(draftDirty({ rows: toDraft([CETI]), base: [PARA] }), true);
    assert.equal(DRAFT_LABEL, "Draft — not saved");
  });

  it("validates the same limits as the server", () => {
    assert.equal(hasErrors(validateDraft([emptyRow()])), false, "blank rows are ignored");
    const missing = row({ medicine: "Paracetamol" });
    assert.deepEqual(validateDraft([missing]).errors[missing.key], { dose: "Required", frequency: "Required", duration: "Required" });
    const long = row({ ...PARA, instructions: "", dose: "x".repeat(121) });
    assert.equal(validateDraft([long]).errors[long.key]?.dose, "Up to 120 characters");
    const longIns = row({ ...PARA, instructions: "y".repeat(501) });
    assert.equal(validateDraft([longIns]).errors[longIns.key]?.instructions, "Up to 500 characters");
    const control = row({ ...PARA, instructions: "", frequency: "twice\na day" });
    assert.equal(validateDraft([control]).errors[control.key]?.frequency, "Use plain text on one line");
    const many = Array.from({ length: 21 }, () => row({ ...PARA, instructions: "" }));
    assert.equal(validateDraft(many).tooMany, true);
    assert.equal(hasErrors(validateDraft(toDraft([PARA, CETI]))), false);
  });

  it("shows the cards from consultation start; edits match the server's rule", () => {
    const today = "2026-11-26";
    assert.equal(consultationPhase({ status: "in_consultation", date: "2026-11-25" }, today), "editable");
    assert.equal(consultationPhase({ status: "completed", date: today }, today), "editable");
    assert.equal(consultationPhase({ status: "completed", date: "2026-11-25" }, today), "readonly");
    for (const status of ["scheduled", "no_show", "cancelled", "rescheduled"] as const) {
      assert.equal(consultationPhase({ status, date: today }, today), "hidden", status);
    }
  });

  it("notes are a draft only when the text changed", () => {
    assert.equal(notesDirty(null), false);
    assert.equal(notesDirty({ text: "Asthma ", original: "Asthma" }), false);
    assert.equal(notesDirty({ text: "", original: null }), false);
    assert.equal(notesDirty({ text: "Asthma; penicillin allergy", original: "Asthma" }), true);
  });

  it("labels the saved time in India time", () => {
    assert.equal(savedAtLabel("2026-11-26T05:20:00.000Z", "2026-11-26"), "Today · 10:50 AM");
    // 18:40 UTC on the 26th is 00:10 on the 27th in India.
    assert.equal(savedAtLabel("2026-11-26T18:40:00.000Z", "2026-11-27"), "Today · 12:10 AM");
  });
});

describe("unsaved-changes guard (48c)", () => {
  it("navigates at once with no guard, and lets a guard block and continue later", () => {
    const went: string[] = [];
    guardedNavigate(() => went.push("free"));
    assert.deepEqual(went, ["free"]);

    let held: (() => void) | null = null;
    const clear = setLeaveGuard((proceed) => {
      held = proceed;
      return true;
    });
    assert.equal(hasLeaveGuard(), true);
    guardedNavigate(() => went.push("blocked"));
    assert.deepEqual(went, ["free"], "blocked until the user chooses");
    held!();
    assert.deepEqual(went, ["free", "blocked"]);
    clear();
    assert.equal(hasLeaveGuard(), false);
  });

  it("clearing an old guard never removes a newer one", () => {
    const clearOld = setLeaveGuard(() => true);
    const clearNew = setLeaveGuard(() => true);
    clearOld();
    assert.equal(hasLeaveGuard(), true);
    clearNew();
    assert.equal(hasLeaveGuard(), false);
  });

  it("the visit screens, the shell and sign-out all go through it", () => {
    const real = read("src/features/staff/components/doctor/appointments/DoctorAppointmentScreen.tsx");
    const sample = read("src/features/staff/components/doctor/appointments/SampleVisitScreen.tsx");
    for (const [name, text] of [["real", real], ["sample", sample]] as const) {
      assert.match(text, /useLeaveGuard\(/, name);
      assert.match(text, /Leave without saving\?/, name);
      assert.match(text, /Complete without saving\?/, name);
      assert.match(text, /guard\.confirmLeave\(\(\) => router\.push\(doctorPaths\.appointments\(\)\)\)/, name);
    }
    assert.match(read("src/features/staff/hooks/useLeaveGuard.ts"), /usePreventRemove\(/);
    // Plan 52: the tablet bar, desktop navbar and their More menu replaced the sidebar.
    for (const f of [
      "src/features/staff/components/shell/StaffBottomNav.tsx",
      "src/features/staff/components/shell/StaffProfileMenu.tsx",
      "src/shared/components/nav/FloatingTabBar.tsx",
      "src/shared/components/nav/PillNavbar.tsx",
      "src/shared/components/nav/NavMoreMenu.tsx",
    ]) {
      const text = read(f);
      assert.match(text, /guardedNavigate\(/, f);
      assert.ok(!/onPress=\{\(\) => router\.push\(item\.href\)\}/.test(text), `${f}: no unguarded nav item`);
    }
    assert.match(read("src/features/staff/components/shell/StaffProfileMenu.tsx"), /guardedNavigate\(\(\) => \{\s*setLeaving\(true\);\s*void signOut\(\)/);
  });
});

describe("medical notes stay with authorized clinicians (48c)", () => {
  it("the allow-list keeps notes and drops contact details", () => {
    const p = toConsultationPatient({
      id: "p1",
      fullName: "Asha Verma",
      dateOfBirth: "1990-04-12",
      gender: "female",
      phone: "+919800000001",
      email: "asha@example.com",
      address: "12 MG Road",
      medicalNotes: "Asthma",
    });
    assert.deepEqual(p, { id: "p1", fullName: "Asha Verma", dateOfBirth: "1990-04-12", gender: "female", medicalNotes: "Asthma" });
    assert.equal(toConsultationPatient({ id: "p", fullName: "x", dateOfBirth: "2000-01-01", medicalNotes: "  " }).medicalNotes, null);
  });

  it("only the consultation files hold notes in the Doctor workspace; patient code never does", () => {
    const allowed = new Set([
      "src/features/staff/lib/consultation-patient.ts",
      "src/features/staff/api/consultation.ts",
      "src/features/staff/components/doctor/appointments/ConsultationPanel.tsx",
    ]);
    const walk = (dir: string): string[] =>
      readdirSync(new URL(`../${dir}`, import.meta.url)).flatMap((name) => {
        const path = join(dir, name);
        return statSync(new URL(`../${path}`, import.meta.url)).isDirectory() ? walk(path) : [path];
      });
    const holders = walk("src/features/staff").filter((f) => /\.(ts|tsx)$/.test(f) && /medicalNotes/.test(code(f)));
    assert.deepEqual(holders.sort(), [...allowed].sort());
    // The patient app (screens and APIs) never reads notes.
    for (const f of [...walk("src/features/patients"), ...walk("src/app/patient")].filter((x) => /\.(ts|tsx)$/.test(x))) {
      assert.ok(!/medicalNotes|medical_notes/.test(code(f)), f);
    }
  });

  it("notes are written with PATCH and only the notes field", () => {
    const api = read("src/features/staff/api/consultation.ts");
    assert.match(api, /method: "PATCH"/);
    assert.match(api, /body: \{ medicalNotes: trimmed \? trimmed : null \}/);
  });
});

describe("prescriptions API calls and privacy (48c)", () => {
  it("reads and saves through /api/v1/prescriptions, saving the whole list with POST", () => {
    const api = read("src/features/staff/api/prescriptions.ts");
    assert.match(api, /`\/api\/v1\/prescriptions\/appointments\/\$\{encodeURIComponent\(appointmentId\)\}`/);
    assert.match(api, /method: "POST",\s*body: \{ medicines \}/);
    assert.match(api, /`\/api\/v1\/prescriptions\/patients\/\$\{encodeURIComponent\(patientId\)\}/);
  });

  it("new files store nothing on the device and log nothing", () => {
    for (const f of [
      "src/features/staff/lib/prescriptions.ts",
      "src/features/staff/lib/consultation-patient.ts",
      "src/features/staff/api/prescriptions.ts",
      "src/features/staff/api/consultation.ts",
      "src/features/staff/hooks/useConsultation.ts",
      "src/features/staff/hooks/useLeaveGuard.ts",
      "src/shared/lib/leave-guard.ts",
      "src/features/staff/components/doctor/appointments/ConsultationPanel.tsx",
      "src/features/staff/components/doctor/appointments/PrescriptionEditor.tsx",
      "src/features/staff/components/doctor/appointments/SampleConsultation.tsx",
      "src/features/staff/demo/consultation-rules.ts",
    ]) {
      const text = read(f);
      assert.ok(!/AsyncStorage|SecureStore|localStorage|sessionStorage|console\./.test(text), f);
    }
  });

  it("the live event refreshes the prescription sections", () => {
    assert.deepEqual(parseEvent(JSON.stringify({ type: "prescriptions.changed", appointmentId: "a1" })), { type: "prescriptions.changed", appointmentId: "a1" });
    assert.equal(parseEvent(JSON.stringify({ type: "prescriptions.changed" })), null);
    assert.equal(parseEvent(JSON.stringify({ type: "prescriptions.changed", appointmentId: "x".repeat(65) })), null);
    assert.match(read("src/features/staff/hooks/useSections.ts"), /useLiveEvent\("prescriptions\.changed", onPrescription\)/);
    assert.match(read("src/features/staff/hooks/useConsultation.ts"), /prescriptionKeys: \["prescription", "earlier"\]/);
  });

  it("a failed Start consultation keeps its error on screen (no reload that would wipe it)", () => {
    const screen = read("src/features/staff/components/doctor/appointments/DoctorAppointmentScreen.tsx");
    const catchBlock = screen.match(/\} catch \(e\) \{([\s\S]*?)\} finally \{/)?.[1] ?? "";
    assert.match(catchBlock, /setError\(/);
    assert.ok(!/onChanged\(\)/.test(catchBlock), "no reload after a failure");
  });

  it("the real visit screen keeps the drafts itself, so a reload never wipes them", () => {
    const screen = read("src/features/staff/components/doctor/appointments/DoctorAppointmentScreen.tsx");
    assert.match(screen, /useState<PrescriptionDraft>\(null\)/);
    assert.match(screen, /useState<NotesDraft>\(null\)/);
    assert.match(screen, /<ConsultationPanel/);
    assert.match(screen, /phase !== "hidden"/);
  });
});

describe("sample consultation (48c, Q4)", () => {
  const NOW = new Date("2026-11-26T05:20:00Z"); // 10:50 India time
  const visit = (id: string, status: SampleVisit["status"], date = "2026-11-26", doctorId = SAMPLE_SELF_DOCTOR_ID): SampleVisit => ({
    id,
    patientId: "p1",
    doctorId,
    date,
    startTime: "10:30",
    endTime: "10:45",
    status,
    reason: null,
    rescheduledFrom: null,
  });
  const state = (visits: SampleVisit[]): StaffDemoState => ({ doctors: [], patients: [], hours: {}, visits, requests: [], history: [], seq: 1 });

  it("starts today's scheduled sample visit and completes it, with the server's rules", () => {
    const s = state([visit("v1", "scheduled"), visit("v2", "scheduled", "2026-11-27"), visit("v3", "scheduled", "2026-11-26", "other")]);
    const started = setSampleVisitStatus(s, "v1", SAMPLE_SELF_DOCTOR_ID, "in_consultation", NOW);
    assert.ok(started.ok);
    assert.equal(started.state.visits[0]!.status, "in_consultation");
    const done = setSampleVisitStatus(started.state, "v1", SAMPLE_SELF_DOCTOR_ID, "completed", NOW);
    assert.ok(done.ok && done.state.visits[0]!.status === "completed");
    assert.equal(setSampleVisitStatus(s, "v2", SAMPLE_SELF_DOCTOR_ID, "in_consultation", NOW).ok, false, "not today");
    assert.equal(setSampleVisitStatus(s, "v1", SAMPLE_SELF_DOCTOR_ID, "completed", NOW).ok, false, "start first");
    const other = setSampleVisitStatus(s, "v3", SAMPLE_SELF_DOCTOR_ID, "in_consultation", NOW);
    assert.ok(!other.ok && other.code === "NOT_FOUND");
  });

  it("saves the sample prescription only while it may be edited", () => {
    const s = state([visit("open", "in_consultation"), visit("sched", "scheduled"), visit("old", "completed", "2026-11-20")]);
    const saved = saveSamplePrescription(s, "open", SAMPLE_SELF_DOCTOR_ID, [PARA], NOW);
    assert.ok(saved.ok);
    assert.deepEqual(saved.state.prescriptions?.open, { savedAt: NOW.toISOString(), medicines: [PARA] });
    assert.equal(s.prescriptions, undefined, "the old state is untouched");
    assert.equal(saveSamplePrescription(s, "sched", SAMPLE_SELF_DOCTOR_ID, [PARA], NOW).ok, false);
    assert.equal(saveSamplePrescription(s, "old", SAMPLE_SELF_DOCTOR_ID, [PARA], NOW).ok, false);
    assert.equal(saveSamplePrescription(s, "open", SAMPLE_SELF_DOCTOR_ID, [{ ...PARA, dose: " " }], NOW).ok, false);
  });

  it("the sample cards load only behind the literal demo guard, never by a static import", () => {
    const screen = read("src/features/staff/components/doctor/appointments/SampleVisitScreen.tsx");
    assert.ok(!/^import \{[^}]*SampleConsultation[^}]*\} from "\.\/SampleConsultation"/m.test(screen), "no static value import");
    assert.match(screen, /__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\s*\?[^:]*require\("\.\/SampleConsultation"\)/);
    assert.ok(!/\(Sample\)/.test(screen), "no (Sample) label in the always-bundled screen");
    assert.ok(!/\(Sample\)|sample/i.test(code("src/features/staff/components/doctor/appointments/PrescriptionEditor.tsx")), "the shared editor has no sample texts");
  });

  it("sample screens never call the prescriptions or notes API", () => {
    for (const f of ["SampleConsultation.tsx", "SampleVisitScreen.tsx"]) {
      const text = read(`src/features/staff/components/doctor/appointments/${f}`);
      assert.ok(!/api\/(prescriptions|consultation)|authedRequest/.test(text), f);
      assert.match(text, /\(Sample\)|sample/i, f);
    }
  });
});
