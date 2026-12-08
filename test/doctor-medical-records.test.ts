/// <reference types="node" />
/* Plan 49d: a doctor's read-only view of a patient's uploaded files. Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const API = "src/features/staff/api/medical-records.ts";
const HOOK = "src/features/staff/hooks/usePatientRecords.ts";
const SECTION = "src/features/staff/components/doctor/patients/PatientRecordsSection.tsx";
const PANEL = "src/features/staff/components/doctor/appointments/ConsultationPanel.tsx";
const PATIENT = "src/features/staff/components/doctor/patients/DoctorPatientScreen.tsx";
const SAMPLE_PATIENT = "src/features/staff/components/doctor/patients/SamplePatientScreen.tsx";
const SAMPLE_VISIT = "src/features/staff/components/doctor/appointments/SampleConsultation.tsx";

describe("doctor medical records (49d): API and privacy", () => {
  it("calls only the doctor list and the short-lived file link, with the ID in the path only", () => {
    const src = code(API);
    const urls = [...src.matchAll(/`([^`]*)`/g)].map((m) => m[1]!);
    assert.deepEqual(urls, [
      "/api/v1/medical-records/patients/${encodeURIComponent(patientId)}${query({ page, pageSize })}",
      "/api/v1/medical-records/${encodeURIComponent(id)}/file",
    ]);
    assert.doesNotMatch(src, /method:/, "read-only: no POST, PATCH or DELETE");
  });

  it("offers no upload, rename or delete, and stores nothing on the device", () => {
    for (const file of [API, HOOK, SECTION]) {
      const src = code(file);
      assert.doesNotMatch(src, /DocumentPicker|uploadRecord|deleteRecord|canDelete|method: "DELETE"/, file);
      assert.doesNotMatch(src, /AsyncStorage|SecureStore|localStorage|sessionStorage|FileSystem/, file);
      assert.doesNotMatch(src, /storageKey|storage_key|supabase|medicalNotes/i, file);
    }
  });

  it("opens a file through the link only: new tab on web, in-app browser on phones", () => {
    const src = code(SECTION);
    assert.match(src, /const \{ url \} = await getPatientRecordLink\(id\)/);
    assert.match(src, /window\.open\(url, "_blank", "noopener,noreferrer"\)/);
    assert.match(src, /WebBrowser\.openBrowserAsync\(url\)/);
  });

  it("catches up on reconnect and has a Refresh button (the records event goes to the patient only)", () => {
    assert.match(code(HOOK), /useLiveEvent\("connected", remote\.refresh\)/);
    assert.doesNotMatch(code(HOOK), /medical_records\.changed/);
    assert.match(code(SECTION), /title="Refresh"/);
  });

  it("has loading, error with retry and empty states through the shared section body", () => {
    const src = code(SECTION);
    assert.match(src, /<SectionBody\s+section=\{records\}/);
    assert.match(src, /title: "No records uploaded"/);
  });
});

describe("doctor medical records (49d): where it shows", () => {
  it("appears on the visit once the consultation has started, right under the medical record", () => {
    const src = code(PANEL);
    const card = src.indexOf("<MedicalRecordCard");
    const section = src.indexOf("<PatientRecordsSection patientId={patientId} today={today} />");
    assert.ok(card >= 0 && section > card, "under the Medical record card");
    assert.ok(section < src.indexOf('<SectionCard title="Recent visits with you"'));
  });

  it("appears on the doctor's patient page", () => {
    assert.match(code(PATIENT), /<PatientRecordsSection patientId=\{p\.id\} today=\{today\} \/>/);
  });

  it("demo screens show a labelled sample note and never call the real API", () => {
    for (const file of [SAMPLE_PATIENT, SAMPLE_VISIT]) {
      const src = code(file);
      assert.match(src, /<SampleRecordsSection \/>/, file);
      assert.doesNotMatch(src, /<PatientRecordsSection/, file);
    }
    const sample = code(SECTION).slice(code(SECTION).indexOf("export function SampleRecordsSection"));
    assert.match(sample, /Medical records \(Sample\)/);
    assert.doesNotMatch(sample, /usePatientRecords|getPatientRecordLink/);
  });

  it("uses only existing design-system components", () => {
    const imports = [...read(SECTION).matchAll(/from "([^"]+)"/g)].map((m) => m[1]!);
    for (const i of imports) {
      assert.ok(i.startsWith("@/shared/") || i.startsWith(".") || ["react", "react-native", "expo-web-browser"].includes(i), i);
    }
  });
});
