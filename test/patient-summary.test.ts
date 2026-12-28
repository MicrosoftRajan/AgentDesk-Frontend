/// <reference types="node" />
/* Doctor "Ask AI" patient summary (plan 39e). Run with `npm test`. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
  citationLabel,
  coverageLine,
  generatedAtLabel,
  previousQuestions,
  questionProblemText,
  SUMMARY_PROBLEM_TEXT,
  SUMMARY_SECTION_ORDER,
  SUMMARY_SECTION_TITLES,
  summaryProblem,
} from "../src/features/staff/lib/patient-summary.ts";

const read = (p: string) => readFileSync(p, "utf8");
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

const PANEL = "src/features/staff/components/doctor/patients/PatientAiSummary.tsx";
const SCREEN = "src/features/staff/components/doctor/patients/DoctorPatientScreen.tsx";
const SAMPLE_SCREEN = "src/features/staff/components/doctor/patients/SamplePatientScreen.tsx";
const API = "src/features/staff/api/patient-summary.ts";

describe("API call (39e)", () => {
  it("POSTs to the patient's ai-summary route with no body", () => {
    const src = read(API);
    assert.match(src, /\/api\/v1\/patients\/\$\{encodeURIComponent\(id\)\}\/ai-summary`, \{ method: "POST" \}\)/);
    assert.ok(!/body:/.test(src.slice(0, src.indexOf("ai-summary`") + 60)), "no request body: the patient comes only from the path");
  });
});

describe("panel states (39e)", () => {
  it("maps server errors to honest states", () => {
    assert.equal(summaryProblem({ status: 503, code: "AI_UNAVAILABLE" }), "unavailable");
    assert.equal(summaryProblem({ status: 429, code: "RATE_LIMITED" }), "rate_limited");
    assert.equal(summaryProblem({ status: 404, code: "PATIENT_NOT_FOUND" }), "not_found");
    assert.equal(summaryProblem({ status: 502, code: "AI_SUMMARY_FAILED" }), "failed");
    assert.equal(summaryProblem({ status: 0, code: "NETWORK" }), "failed");
  });

  it("says plainly when the feature is pending, and offers retry only where it can help", () => {
    assert.equal(SUMMARY_PROBLEM_TEXT.unavailable.title, "AI summaries aren't available yet");
    assert.match(SUMMARY_PROBLEM_TEXT.unavailable.description, /pending\. No summary was created/);
    assert.equal(SUMMARY_PROBLEM_TEXT.unavailable.retry, false);
    assert.equal(SUMMARY_PROBLEM_TEXT.not_found.retry, false);
    assert.equal(SUMMARY_PROBLEM_TEXT.failed.retry, true);
    assert.equal(SUMMARY_PROBLEM_TEXT.rate_limited.retry, true);
  });

  it("lists the five sections in order", () => {
    assert.deepEqual(
      SUMMARY_SECTION_ORDER.map((s) => SUMMARY_SECTION_TITLES[s]),
      ["Medical history", "Previous consultations", "Prescriptions", "Reports and observations", "Missing or conflicting"],
    );
  });

  it("labels citations, coverage and generation time", () => {
    assert.equal(citationLabel({ type: "notes" }), "Medical notes");
    assert.equal(citationLabel({ type: "visit", date: "2026-06-10", startTime: "10:00", status: "completed" }), "Visit 10 Jun 2026");
    assert.equal(
      coverageLine({ visits: 3, from: "2026-06-10", to: "2026-12-01", notesIncluded: true }),
      "Based on 3 visits with you (10 Jun 2026 – 1 Dec 2026) and the medical notes.",
    );
    assert.equal(coverageLine({ visits: 0, from: null, to: null, notesIncluded: false }), "Based on no visits with you; no medical notes.");
    assert.equal(coverageLine({ visits: 1, from: "2026-10-01", to: "2026-10-01", notesIncluded: false }), "Based on 1 visit with you (1 Oct 2026); no medical notes.");
    assert.equal(generatedAtLabel("2026-11-26T05:20:00.000Z"), "Generated at 10:50");
  });

  it("the panel shows the notice, sources, coverage, Regenerate and Retry", () => {
    const src = read(PANEL);
    for (const text of ["{notice}", "citationLabel", "coverageLine", "generatedAtLabel", 'title="Regenerate"', 'title="Try again"', "It doesn&apos;t diagnose or prescribe" /* plan 77: shows as "doesn't" */]) {
      assert.ok(src.includes(text), text);
    }
  });
});

describe("questions (plan 99)", () => {
  const BOX = "src/features/staff/components/doctor/patients/PatientQuestion.tsx";
  it("the box appears only when the server offers questions, and another patient starts without it", () => {
    const panel = read(PANEL);
    assert.match(panel, /setQuestions\(data\.questions === true\)/);
    assert.match(panel, /setPrevPatientId\(patientId\);\s*setQuestions\(false\);/);
    assert.match(panel, /\{questions \? \([\s\S]*<PatientQuestion key=\{patientId\} patientId=\{patientId\}/);
  });
  it("sends the question and at most three earlier questions, never an answer or a patient in the body", () => {
    assert.deepEqual(previousQuestions(["a", "b", "c", "d"]), ["b", "c", "d"]);
    const src = read(API);
    assert.match(src, /\/ai-question`, \{ method: "POST", body: \{ question, \.\.\.\(previous\.length > 0 \? \{ previous \} : \{\}\) \} \}\)/);
  });
  it("keeps questions in memory only, says the lines come from AI, and logs nothing", () => {
    const src = read(BOX);
    assert.ok(!/AsyncStorage|SecureStore|localStorage|sessionStorage|console\.|router/.test(src));
    assert.match(src, /Lines found by AI\. Check them against the record\./);
    assert.match(src, /accessibilityState=\{\{ busy: true \}\}/);
  });
  it("has a plain message for every failure", () => {
    assert.match(questionProblemText({ status: 429 }), /Too many/);
    assert.match(questionProblemText({ status: 404, code: "PATIENT_NOT_FOUND" }), /you care for/);
    assert.match(questionProblemText({ status: 503 }), /aren't available/);
    assert.match(questionProblemText({ status: 400 }), /different way/);
    for (const e of [{ status: 502, code: "AI_QUESTION_FAILED" }, { status: 0, code: "NETWORK" }, {}]) assert.match(questionProblemText(e), /Nothing was changed/);
  });
});

describe("where Ask AI appears (39e)", () => {
  it("on the real doctor patient screen, with the existing gradient LauncherPill, tied to that patient", () => {
    const src = read(SCREEN);
    assert.match(src, /import \{ LauncherPill \} from "\.\.\/\.\.\/assistant\/LauncherPill"/);
    assert.match(src, /<LauncherPill open=\{askAiFor === p\.id\}/);
    // Labelled on every screen size: the compact icon-only form read as decoration on phones.
    assert.match(src, /<LauncherPill open=\{askAiFor === p\.id\} compact=\{false\}/);
    assert.match(src, /askAiFor === p\.id \? <PatientAiSummary key=\{p\.id\} patientId=\{p\.id\}/);
  });

  it("on each real row of the doctor's Patients list, opening that patient's profile with the summary open", () => {
    const list = read("src/features/staff/components/doctor/patients/DoctorPatientsScreen.tsx");
    const row = list.slice(list.indexOf("function PatientRow"));
    assert.match(row, /<LauncherPill[\s\S]*?compact=\{false\}[\s\S]*?accessibilityLabel=\{`Ask AI about \$\{entry\.fullName\}`\}[\s\S]*?doctorPaths\.patientAskAi\(entry\.id\)/);
    // Not nested inside the row's Pressable (no <button> inside a <button> on the web).
    const rowPressable = row.slice(row.indexOf("<Pressable"), row.indexOf("/>", row.indexOf("<Pressable")));
    assert.ok(!rowPressable.includes("LauncherPill"), "the row Pressable is self-closing and holds no pill");
    assert.match(row, /<Pressable[\s\S]*?className="absolute inset-0[^"]*"\s*\/>/);
    const sample = list.slice(list.indexOf("function SamplePatientsSection"));
    // Sample rows (demo mode) open the sample screen's on-device summary, never the real route.
    assert.match(sample, /doctorPaths\.samplePatientAskAi\(p\.id\)/);
    assert.ok(!/doctorPaths\.patientAskAi/.test(sample), "sample rows never open a real patient's summary");
    assert.match(read("src/features/staff/paths.ts"), /patientAskAi: \(id: string\) => `\/staff\/doctor\/patients\/\$\{encodeURIComponent\(id\)\}\?ask=1`/);
    assert.match(read("src/features/staff/components/doctor/DoctorRoutes.tsx"), /askOnOpen=\{ask === "1"\}/);
    const screen = read(SCREEN);
    assert.match(screen, /useState<string \| null>\(askOnOpen \? id : null\)/);
    assert.match(screen, /router\.setParams\(\{ ask: undefined \}\)/, "ask=1 is used once, not on every reload");
  });

  it("sample patients get a labelled on-device sample summary — never the server, never Cohere", () => {
    const src = read(SAMPLE_SCREEN);
    assert.ok(!/requestPatientSummary|api\/patient-summary|authedRequest/.test(src), "no server call from the sample screen");
    assert.match(src, /load=\{async \(\) => sampleSummary\.buildSamplePatientSummary\(visits, today, new Date\(\)\)\}/);
    assert.match(src, /title=\{sampleSummary\.SAMPLE_SUMMARY_TITLE\}/);
    assert.match(
      src,
      /__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\s*\?[\s\S]{0,120}require\("\.\.\/\.\.\/\.\.\/demo\/sample-patient-summary"\)/,
      "the sample builder loads only inside the literal demo guard",
    );
    assert.ok(!/^import[^;]*sample-patient-summary/m.test(src), "no static import of the sample builder");
    assert.match(read("src/features/staff/components/doctor/DoctorRoutes.tsx"), /<SamplePatientScreen key=\{safe\} id=\{safe\} askOnOpen=\{ask === "1"\} \/>/);
  });

  it("nowhere else for doctors", () => {
    const users = walk("src")
      .filter((p) => /\.(ts|tsx)$/.test(p))
      .filter((p) => /PatientAiSummary|requestPatientSummary/.test(read(p)) && !p.endsWith("PatientAiSummary.tsx") && !p.endsWith("api/patient-summary.ts"));
    assert.deepEqual(users.sort(), [SCREEN, SAMPLE_SCREEN].sort());
  });

  it("no device storage, no Supabase or Cohere in the app, and no made-up summary", () => {
    for (const p of [PANEL, API, "src/features/staff/lib/patient-summary.ts"]) {
      const src = read(p);
      assert.ok(!/AsyncStorage|SecureStore|localStorage|sessionStorage|writeSession/.test(src), `${p}: no storage`);
      assert.ok(!/cohere|supabase/i.test(src.replace(/Cohere,? /g, "")), `${p}: no direct AI or database calls`);
      assert.ok(!/DEMO|sample|fixture/i.test(src.replace(/no sample or fallback summary/, "")), `${p}: no sample summaries`);
    }
    const all = walk("src").filter((p) => /\.(ts|tsx)$/.test(p)).map(read).join("\n");
    assert.ok(!/api\.cohere|COHERE_API_KEY/.test(all), "Cohere URL and key are server-only");
  });
});

describe("sample summary builder (39e follow-up, demo mode only)", async () => {
  const { buildSamplePatientSummary, SAMPLE_SUMMARY_NOTICE, SAMPLE_SUMMARY_TITLE, SAMPLE_SUMMARY_SUBTITLE } = await import(
    "../src/features/staff/demo/sample-patient-summary.ts"
  );
  const v = (date: string, status: "completed" | "no_show" | "scheduled" | "cancelled", reason: string | null) => ({ date, startTime: "10:00:00", status, reason });
  const NOW = new Date("2026-12-04T05:20:00Z");

  it("is labelled as sample, not AI", () => {
    assert.equal(SAMPLE_SUMMARY_TITLE, "Sample summary");
    assert.match(SAMPLE_SUMMARY_SUBTITLE, /Not AI and not a real patient/);
    assert.match(SAMPLE_SUMMARY_NOTICE, /not by AI/);
    assert.equal(buildSamplePatientSummary([], "2026-12-04", NOW).summary.model, "sample");
  });

  it("uses only the sample visits, each item cited, with honest gaps", () => {
    const r = buildSamplePatientSummary(
      [v("2026-12-08", "scheduled", "General check-up"), v("2026-12-03", "completed", "Fever for three days"), v("2026-12-02", "no_show", "Follow-up")],
      "2026-12-04",
      NOW,
    );
    const s = r.summary.sections;
    assert.deepEqual(s.consultations.map((i) => i.text), ["Follow-up — no-show.", "Fever for three days — completed.", "Upcoming: General check-up is scheduled."]);
    assert.ok(s.consultations.every((i) => i.sources.length === 1 && i.sources[0]?.type === "visit"));
    assert.deepEqual(s.medicalHistory, []);
    assert.deepEqual(s.prescriptions, []);
    assert.deepEqual(
      s.missingOrConflicting.map((i) => i.text),
      ["Sample data has no medical notes.", "This sample doesn't include prescriptions or uploaded reports.", "A no-show is recorded with no follow-up outcome noted."],
    );
    assert.deepEqual(r.summary.coverage, { visits: 3, from: "2026-12-02", to: "2026-12-08", notesIncluded: false });
  });

  it("says so when there are no sample visits", () => {
    const r = buildSamplePatientSummary([], "2026-12-04", NOW);
    assert.equal(r.summary.sections.missingOrConflicting[0]?.text, "There are no sample visits with this patient.");
    assert.deepEqual(r.summary.sections.consultations, []);
  });

  it("makes no network or storage calls", () => {
    const src = read("src/features/staff/demo/sample-patient-summary.ts");
    assert.ok(!/fetch|authedRequest|request\(|cohere\.com|localStorage|AsyncStorage|SecureStore/.test(src));
  });
});
