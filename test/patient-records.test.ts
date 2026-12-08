/// <reference types="node" />
/* Plan 49c: the patient's Medical Records screen (upload, open, delete). Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  cleanFileName,
  formatBytes,
  formatRecordDate,
  pickedFileProblem,
  pickedMime,
  RECORD_MAX_BYTES,
  RECORD_TYPE_OPTIONS,
  titleFromFileName,
  validateRecordForm,
} from "../src/features/patients/lib/records.ts";
import { parseEvent } from "../src/shared/live/protocol.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const API = "src/features/patients/api/records.ts";
const HOOK = "src/features/patients/hooks/useMedicalRecords.ts";
const LIB = "src/features/patients/lib/records.ts";
const SCREEN = "src/features/patients/components/records/RecordsScreen.tsx";
const DIALOG = "src/features/patients/components/records/UploadRecordDialog.tsx";
const ZONE = "src/features/patients/components/records/DropZone.tsx";
const ZONE_WEB = "src/features/patients/components/records/DropZone.web.tsx";
const FACE = "src/features/patients/components/records/DropZoneFace.tsx";
const SHEET_OLD = "src/features/patients/components/records/UploadRecordSheet.tsx";
const ROUTE = "src/app/patient/records.tsx";
const FILES = [API, HOOK, LIB, SCREEN, DIALOG, ZONE, ZONE_WEB, FACE];

describe("records: picked file checks (the server checks the bytes again)", () => {
  it("allows PDF, JPG and PNG by type, falling back to the extension", () => {
    assert.equal(pickedMime({ name: "a.pdf", mimeType: "application/pdf" }), "application/pdf");
    assert.equal(pickedMime({ name: "scan", mimeType: "image/png" }), "image/png");
    assert.equal(pickedMime({ name: "photo.JPG", mimeType: null }), "image/jpeg");
    assert.equal(pickedMime({ name: "photo.jpg", mimeType: "image/jpg" }), "image/jpeg");
    assert.equal(pickedMime({ name: "virus.exe", mimeType: "application/x-msdownload" }), null);
    assert.equal(pickedMime({ name: "pic.gif", mimeType: "image/gif" }), null);
    assert.equal(pickedMime({ name: "doc.docx" }), null);
  });

  it("refuses wrong types, empty files and files over 10 MB", () => {
    assert.equal(pickedFileProblem({ name: "a.pdf", mimeType: "application/pdf", size: 1000 }), null);
    assert.equal(pickedFileProblem({ name: "a.pdf", mimeType: "application/pdf", size: RECORD_MAX_BYTES }), null);
    assert.match(pickedFileProblem({ name: "a.pdf", mimeType: "application/pdf", size: RECORD_MAX_BYTES + 1 })!, /over 10 MB/);
    assert.match(pickedFileProblem({ name: "a.pdf", mimeType: "application/pdf", size: 0 })!, /empty/);
    assert.match(pickedFileProblem({ name: "a.zip", mimeType: "application/zip", size: 10 })!, /PDF, JPG or PNG/);
  });

  it("cleans file names and suggests a title", () => {
    assert.equal(cleanFileName("C:\\Users\\me\\cbc-report.pdf"), "cbc-report.pdf");
    assert.equal(cleanFileName("../../etc/passwd"), "passwd");
    assert.equal(cleanFileName("bad\u0000name.pdf"), "badname.pdf");
    assert.equal(cleanFileName("///"), "record");
    assert.equal(titleFromFileName("blood_test-march.pdf"), "blood test march");
  });

  it("formats sizes and record dates with the year", () => {
    assert.equal(formatBytes(512), "512 B");
    assert.equal(formatBytes(820 * 1024), "820 KB");
    assert.equal(formatBytes(3.4 * 1024 * 1024), "3.4 MB");
    assert.equal(formatBytes(10 * 1024 * 1024), "10 MB");
    assert.equal(formatRecordDate("2024-10-29"), "29 Oct 2024");
  });
});

describe("records: the details form", () => {
  const today = "2026-12-06";
  const ok = { title: "CBC", recordType: "blood_test" as const, day: "", month: "", year: "" };

  it("needs a title and a type; the date is optional", () => {
    assert.deepEqual(validateRecordForm(ok, today), { errors: {}, recordDate: null });
    assert.ok(validateRecordForm({ ...ok, title: "  " }, today).errors.title);
    assert.ok(validateRecordForm({ ...ok, title: "x".repeat(121) }, today).errors.title);
    assert.ok(validateRecordForm({ ...ok, recordType: null }, today).errors.recordType);
  });

  it("accepts a real past date and refuses future, impossible or partial ones", () => {
    assert.equal(validateRecordForm({ ...ok, day: "29", month: "10", year: "2024" }, today).recordDate, "2024-10-29");
    assert.equal(validateRecordForm({ ...ok, day: "6", month: "12", year: "2026" }, today).recordDate, "2026-12-06");
    assert.ok(validateRecordForm({ ...ok, day: "7", month: "12", year: "2026" }, today).errors.recordDate);
    assert.ok(validateRecordForm({ ...ok, day: "30", month: "2", year: "2025" }, today).errors.recordDate);
    assert.ok(validateRecordForm({ ...ok, day: "", month: "3", year: "" }, today).errors.recordDate);
    assert.ok(validateRecordForm({ ...ok, day: "1", month: "1", year: "1899" }, today).errors.recordDate);
  });

  it("offers exactly the server's five record types", () => {
    assert.deepEqual(RECORD_TYPE_OPTIONS.map((o) => o.value), ["blood_test", "imaging", "outside_prescription", "discharge_summary", "other"]);
  });
});

describe("records: API, privacy and live refresh", () => {
  it("uploads in two steps: details as JSON, then the bytes with their own type", () => {
    const src = code(API);
    assert.match(src, /authedRequest<\{ record: \{ id: string \} \}>\("\/api\/v1\/medical-records", \{ method: "POST", body: details \}\)/);
    assert.match(src, /\/api\/v1\/medical-records\/\$\{encodeURIComponent\(record\.id\)\}\/file`, \{\s*method: "POST",\s*file: \{ body: file, type: details\.mimeType \}/);
    assert.match(src, /\/api\/v1\/medical-records\/mine/);
    assert.match(src, /method: "DELETE"/);
  });

  it("never puts a title or file name in a URL", () => {
    const src = code(API);
    for (const m of src.matchAll(/`([^`]*)`/g)) assert.doesNotMatch(m[1]!, /title|fileName/, m[1]);
    assert.doesNotMatch(src, /query\(\{[^}]*(title|fileName)/);
  });

  it("stores nothing on the device and keeps the picker from caching or base64-copying the file", () => {
    for (const file of FILES) assert.doesNotMatch(code(file), /AsyncStorage|SecureStore|localStorage|sessionStorage|FileSystem/, file);
    const dialog = code(DIALOG);
    assert.match(dialog, /copyToCacheDirectory: false/);
    assert.match(dialog, /base64: false/);
    assert.match(dialog, /type: \[\.\.\.RECORD_MIME_TYPES\]/);
  });

  it("never names storage keys, patient IDs, medical notes or Supabase", () => {
    for (const file of FILES) assert.doesNotMatch(code(file), /storageKey|storage_key|patientId|medicalNotes|supabase/i, file);
  });

  it("refetches on the patient's own records event and on reconnect", () => {
    const src = code(HOOK);
    assert.match(src, /useLiveEvent\("medical_records\.changed", remote\.refresh\)/);
    assert.match(src, /useLiveEvent\("connected", remote\.refresh\)/);
    assert.deepEqual(parseEvent(JSON.stringify({ type: "medical_records.changed" })), { type: "medical_records.changed" });
    assert.deepEqual(parseEvent(JSON.stringify({ type: "medical_records.changed", patientId: "x" })), { type: "medical_records.changed" }, "extra fields are dropped");
  });

  it("the shared request sends a file as the raw body with its own Content-Type", () => {
    const src = code("src/shared/api/client.ts");
    assert.match(src, /init\.file \? \{ "Content-Type": init\.file\.type \}/);
    assert.match(src, /body: init\.file \? init\.file\.body :/);
  });
});

describe("records: screens", () => {
  it("the route keeps the demo branch and no longer shows the pending screen", () => {
    const src = code(ROUTE);
    assert.match(src, /useDemoData\("medicalRecords"\)/);
    assert.match(src, /<DemoRecordsScreen items=\{demo\} \/>/);
    assert.match(src, /<RecordsScreen \/>/);
    assert.doesNotMatch(src, /PendingScreen|isn't available yet/);
  });

  it("the screen has loading, error with retry and empty states, and confirms before deleting", () => {
    const src = code(SCREEN);
    assert.match(src, /list\.status === "loading"/);
    assert.match(src, /<SectionError error=\{list\.error\} onRetry=\{list\.reload\} \/>/);
    assert.match(src, /title="No records yet"/);
    assert.match(src, /title="Delete this record\?"/);
    assert.match(src, /r\.canDelete \?/);
  });

  it("opens a file through the short-lived link only (new tab on web, in-app browser on phones)", () => {
    const src = code(SCREEN);
    assert.match(src, /const \{ url \} = await getRecordLink\(record\.id\)/);
    assert.match(src, /window\.open\(url, "_blank", "noopener,noreferrer"\)/);
    assert.match(src, /WebBrowser\.openBrowserAsync\(url\)/);
  });

  it("uses only existing design-system components", () => {
    for (const file of [SCREEN, DIALOG, ZONE, ZONE_WEB, FACE]) {
      const imports = [...read(file).matchAll(/from "([^"]+)"/g)].map((m) => m[1]!);
      for (const i of imports) {
        assert.ok(
          i.startsWith("@/shared/") || i.startsWith(".") || ["react", "react-native", "react-native-reanimated", "expo-document-picker", "expo-web-browser"].includes(i),
          `${file} imports ${i}`,
        );
      }
    }
  });
});

describe("records: the animated upload dialog (plan 50)", () => {
  it("replaces the old sheet and is opened from the screen", () => {
    assert.throws(() => read(SHEET_OLD), "UploadRecordSheet.tsx is gone");
    const screen = code(SCREEN);
    assert.match(screen, /<UploadRecordDialog\s+visible=\{uploading\}/);
    assert.doesNotMatch(screen, /DocumentPicker|UploadRecordSheet/);
  });

  it("checks picked and dropped files the same way, and refuses inline with a shake", () => {
    const src = code(DIALOG);
    assert.equal((src.match(/pickedFileProblem\(/g) ?? []).length, 3, "picked (type, then size) and dropped");
    assert.match(src, /const drop = \(dropped: File\)/);
    assert.match(src, /setShakeKey\(\(k\) => k \+ 1\)/);
    assert.doesNotMatch(src, /toast/i, "refusals show in the dialog");
  });

  it("can't be dismissed while uploading and never shows a made-up percentage", () => {
    const src = code(DIALOG);
    assert.match(src, /dismissible=\{!busy\}/);
    assert.match(src, /onClose=\{busy \? \(\) => \{\} : onClose\}/);
    assert.match(src, /accessibilityRole="progressbar"/);
    assert.doesNotMatch(src, /%/);
  });

  it("drag and drop is web-only, uses the browser's own events and takes the first file", () => {
    const web = code(ZONE_WEB);
    for (const ev of ["dragenter", "dragover", "dragleave", "drop"]) assert.match(web, new RegExp(`addEventListener\\("${ev}"`));
    assert.match(web, /removeEventListener\("drop"/);
    assert.match(web, /dataTransfer\?\.files\?\.\[0\]/);
    assert.doesNotMatch(code(ZONE), /addEventListener|dataTransfer/);
  });

  it("animates only transform and opacity, honours Reduce Motion, and uses theme timing", () => {
    for (const file of [DIALOG, FACE]) {
      const src = code(file);
      assert.match(src, /useReducedMotion\(\)/, file);
      assert.doesNotMatch(src, /backgroundColor|borderColor|#[0-9a-f]{3,6}\b/i, file);
    }
    const presets = code("src/shared/components/ui/motion-presets.ts");
    for (const name of ["rowIn", "rowOut", "markIn"]) assert.match(presets, new RegExp(`export const ${name}`));
    assert.equal((presets.match(/reduceMotion\(ReduceMotion\.System\)/g) ?? []).length >= 6, true);
  });
});
