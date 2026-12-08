/// <reference types="node" />
/* Development-only demo data (plan 31): fixture shape, the on/off rule, and isolation from real
data. Run with `npm test`. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, it } from "node:test";

import { isDemoDataEnabled } from "../src/features/patients/fixtures/demo-mode.ts";
import { demoMedicalRecords } from "../src/features/patients/fixtures/medical-records.ts";
import { demoNotifications } from "../src/features/patients/fixtures/notifications.ts";
import { demoPayments } from "../src/features/patients/fixtures/payments.ts";
import { demoPrescriptions } from "../src/features/patients/fixtures/prescriptions.ts";

const all = { demoNotifications, demoMedicalRecords, demoPrescriptions, demoPayments };
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function realDay(value: string) {
  const day = value.slice(0, 10);
  assert.match(day, ISO_DAY, value);
  const d = new Date(`${day}T00:00:00Z`);
  assert.equal(d.toISOString().slice(0, 10), day, `not a real date: ${value}`);
}

describe("demo fixtures", () => {
  it("has the planned counts", () => {
    assert.equal(demoNotifications.length, 6);
    assert.equal(demoMedicalRecords.length, 4);
    assert.equal(demoPrescriptions.length, 3);
    assert.equal(demoPayments.length, 4);
  });

  it("marks every record as sample and gives each a unique id", () => {
    const ids = new Set<string>();
    for (const [name, list] of Object.entries(all)) {
      for (const item of list) {
        assert.equal(item.sample, true, `${name} ${item.id}`);
        assert.ok(item.id.startsWith("demo-"), item.id);
        assert.ok(!ids.has(item.id), `duplicate id ${item.id}`);
        ids.add(item.id);
      }
    }
  });

  it("has required fields and real dates", () => {
    for (const n of demoNotifications) {
      assert.ok(n.title && n.message && n.category && typeof n.isRead === "boolean");
      assert.ok(!Number.isNaN(Date.parse(n.createdAt)), n.createdAt);
      realDay(n.createdAt);
    }
    for (const r of demoMedicalRecords) {
      assert.ok(r.title && r.category && r.description);
      assert.equal(r.status, "Sample");
      realDay(r.recordDate);
    }
    for (const p of demoPrescriptions) {
      assert.ok(p.displayTitle && p.medicines.length > 0);
      assert.equal(p.status, "Sample");
      realDay(p.prescribedDate);
    }
    for (const p of demoPayments) {
      assert.ok(p.description && p.amount > 0 && p.paymentMethodLabel);
      realDay(p.displayDate);
    }
  });

  it("never names a prescriber or gives dosing advice", () => {
    for (const p of demoPrescriptions) {
      assert.equal(p.prescriberLabel, "Not issued by a clinician — sample");
      assert.doesNotMatch(JSON.stringify(p), /\bDr\.?\s/);
      for (const m of p.medicines) assert.match(m.note, /not medical advice/);
    }
  });

  it("never presents a payment as real", () => {
    for (const p of demoPayments) {
      assert.match(p.reference, /^DEMO-\d+$/);
      assert.doesNotMatch(p.displayStatus, /paid|success|complete|verified/i);
    }
  });

  it("puts no appointment times or doctors in notifications", () => {
    for (const n of demoNotifications) {
      const text = `${n.title} ${n.message}`;
      assert.doesNotMatch(text, /\bDr\.?\s|\d{1,2}:\d{2}|\b\d{1,2}\s(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/);
    }
  });
});

describe("demo mode switch", () => {
  it("is off by default", () => {
    assert.equal(isDemoDataEnabled({ dev: true, flag: undefined }), false);
    assert.equal(isDemoDataEnabled({ dev: undefined, flag: undefined }), false);
  });

  it("is always off outside development, even with the flag", () => {
    assert.equal(isDemoDataEnabled({ dev: false, flag: "1" }), false);
    assert.equal(isDemoDataEnabled({ dev: "true", flag: "1" }), false);
  });

  it("is on only in development with the flag set to 1", () => {
    assert.equal(isDemoDataEnabled({ dev: true, flag: "1" }), true);
    for (const flag of ["true", "0", "yes", ""]) assert.equal(isDemoDataEnabled({ dev: true, flag }), false, flag);
  });
});

describe("demo data isolation", () => {
  const SRC = join(import.meta.dirname, "..", "src");
  const files: string[] = [];
  (function walk(dir: string) {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(name)) files.push(relative(SRC, path).split(sep).join("/"));
    }
  })(SRC);

  const read = (file: string) => readFileSync(join(SRC, file), "utf8");

  /* Every import from a fixtures module: which names, from where. */
  const fixtureImports = (file: string) => {
    const text = read(file);
    const found: { names: string[]; from: string }[] = [];
    for (const m of text.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+["']([^"']*\/fixtures(?:\/[^"']*)?)["']/g)) {
      found.push({ names: m[1]!.split(",").map((n) => n.trim().replace(/^type\s+/, "")).filter(Boolean), from: m[2]! });
    }
    const other = /require\(["'][^"']*\/fixtures|import\s+\*\s+as\s+\w+\s+from\s+["'][^"']*\/fixtures|import\s+\w+\s+from\s+["'][^"']*\/fixtures/.test(text);
    return { found, other };
  };

  /* Who may import from fixtures, and exactly which names (plan 31 screens, plan 33 switch/labels). */
  const ANY = ["*"];
  const ALLOWED: Record<string, string[]> = {
    "app/patient/notifications.tsx": ANY,
    "app/patient/records.tsx": ANY,
    "app/patient/prescriptions.tsx": ANY,
    "app/patient/payments.tsx": ANY,
    "features/patients/components/demo/DemoScreens.tsx": ANY,
    "features/appointments/api/appointments.ts": ["demoClinic"],
    "features/patients/api/dashboard.ts": ["demoClinic"],
    // Plan 54: sample favourites stay in the demo clinic's memory.
    "features/patients/api/favourites.ts": ["demoClinic"],
    "features/patients/components/SampleDataBanner.tsx": ["DEMO_MODE"],
    "features/patients/components/DemoBadge.tsx": ["DEMO_MODE"],
    // Plan 39b: the bell skips the unread-count request in demo mode.
    "features/patients/components/shell/NotificationButton.tsx": ["DEMO_MODE"],
    "features/appointments/components/DoctorBookingScreen.tsx": ["demoText"],
    "features/appointments/components/AppointmentDetailsScreen.tsx": ["demoText"],
    "features/appointments/components/CancelAppointmentDialog.tsx": ["demoText"],
  };

  it("only the allowed files import fixtures, and only the allowed names", () => {
    for (const f of files.filter((f) => !f.startsWith("features/patients/fixtures/"))) {
      const { found, other } = fixtureImports(f);
      assert.equal(other, false, `${f} imports fixtures in an unexpected form`);
      if (found.length === 0) continue;
      const allowed = ALLOWED[f];
      assert.ok(allowed, `${f} may not import fixtures`);
      if (allowed === ANY) continue;
      for (const { names } of found) for (const n of names) assert.ok(allowed.includes(n), `${f} may not import ${n}`);
    }
  });

  it("hooks, profile and dashboard code never import fixtures; other API code never does", () => {
    const real = files.filter(
      (f) =>
        f.startsWith("shared/api/") ||
        f.startsWith("shared/auth/") ||
        f.startsWith("features/patients/hooks/") ||
        f.startsWith("features/appointments/hooks/") ||
        f.startsWith("features/patients/components/dashboard/") ||
        f.startsWith("features/patients/components/profile/") ||
        f === "features/patients/api/profile.ts" ||
        f === "features/patients/api/types.ts",
    );
    assert.ok(real.length > 10, "scan found the real-data files");
    for (const f of real) assert.equal(fixtureImports(f).found.length, 0, f);
  });

  it("the demo switch is the first line of exactly the 15 API functions, and appears nowhere else", () => {
    const EXPECTED: Record<string, string[]> = {
      // Plan 54 added getMonthAvailability and the three favourites calls.
      "features/appointments/api/appointments.ts": ["listDoctors", "getDoctor", "getAvailability", "getMonthAvailability", "bookAppointment", "listMyAppointments", "getAppointment", "rescheduleAppointment"],
      "features/patients/api/dashboard.ts": ["getScheduledFrom", "getRecentAppointments", "getClinicDoctors", "cancelAppointment"],
      "features/patients/api/favourites.ts": ["listFavouriteDoctors", "addFavouriteDoctor", "removeFavouriteDoctor"],
    };
    let total = 0;
    for (const [file, names] of Object.entries(EXPECTED)) {
      const text = read(file);
      const switched = [...text.matchAll(/const demo = demoClinic\(\);\n {2}if \(demo\) return demo\.(\w+)\(/g)].map((m) => m[1]);
      assert.deepEqual(switched, names, file);
      for (const name of names) {
        const start = text.indexOf(`function ${name}(`);
        const head = text.slice(start, text.indexOf("const demo = demoClinic();", start));
        assert.ok(start >= 0 && !/authedRequest|return |await /.test(head), `${name}: the switch is the first statement`);
      }
      assert.equal((text.match(/demoClinic\(\)/g) ?? []).length, names.length, `${file}: no other demoClinic() calls`);
      total += names.length;
    }
    assert.equal(total, 15);
    for (const f of files) {
      if (f.startsWith("features/patients/fixtures/") || EXPECTED[f]) continue;
      assert.doesNotMatch(read(f), /demoClinic/, f);
    }
  });

  it("the demo clinic is loaded only behind the same literal guard, only from fixtures/index.ts", () => {
    const index = read("features/patients/fixtures/index.ts");
    assert.match(index, /export function demoClinic\(\)[\s\S]*?if \(__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\) \{[\s\S]*?require\("\.\/demo-clinic"\)/);
    const loaders = files.filter((f) => /["'][^"']*demo-clinic(\.ts)?["']/.test(read(f)));
    assert.deepEqual(loaders, ["features/patients/fixtures/index.ts"]);
    assert.match(index, /export function demoText\([\s\S]*?if \(__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\) \{[\s\S]*?require\("\.\/labels"\)/);
    assert.deepEqual(files.filter((f) => /["'][^"']*\/labels(\.ts)?["']/.test(read(f)) && /require|from/.test(read(f))).filter((f) => /\.\/labels/.test(read(f))), ["features/patients/fixtures/index.ts"]);
    for (const mod of ["clinic", "demo-slots"]) {
      const users = files.filter((f) => new RegExp(`["']\\./${mod}(\\.ts)?["']`).test(read(f)));
      assert.deepEqual(users, ["features/patients/fixtures/demo-clinic.ts"], mod);
    }
  });

  it("sample doctors and visits never touch storage, the session, tokens or the network", () => {
    for (const f of ["features/patients/fixtures/demo-clinic.ts", "features/patients/fixtures/demo-slots.ts", "features/patients/fixtures/clinic.ts"]) {
      const code = read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      assert.doesNotMatch(code, /localStorage|sessionStorage|AsyncStorage|SecureStore|indexedDB|sqlite|FileSystem|readSession|writeSession|clearSession|atob|jwt|accessToken|refreshToken|fetch\(|authedRequest|request\(/i, f);
    }
  });

  it("loads the data file only behind the literal dev + flag guard", () => {
    const loaders = files.filter((f) => /["']\.\/data["']|fixtures\/data["']/.test(readFileSync(join(SRC, f), "utf8")));
    assert.deepEqual(loaders, ["features/patients/fixtures/index.ts"]);
    const index = readFileSync(join(SRC, "features/patients/fixtures/index.ts"), "utf8");
    assert.match(index, /if \(__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\) \{[\s\S]*require\("\.\/data"\)/);
  });

  it("plan 31's record fixtures still never cover doctors, patients, slots, or appointments", () => {
    // Sample doctors and visits (plan 33) live only in clinic.ts / demo-clinic.ts, behind demoClinic().
    const types = readFileSync(join(SRC, "features/patients/fixtures/types.ts"), "utf8");
    assert.doesNotMatch(types, /export type Demo(Doctor|Patient|Slot|Appointment|Availability)/);
  });
});
