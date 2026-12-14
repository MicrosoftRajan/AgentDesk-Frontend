/* Plan 69: phone-only code must never reach the website. Phone-only code lives in `phone/` folders and
is reached only through native seam files that each have a `.web.tsx` partner.
Plan 72 (2026-12-14): plan 69 is paused, so phones show the v1.0 patient Home, bar and header again.
Run with `npm test`. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";

const root = join(import.meta.dirname, "..");
const src = join(root, "src");
const read = (path: string) => readFileSync(join(root, path), "utf8");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    return e.isDirectory() ? files(full) : /\.(ts|tsx)$/.test(e.name) ? [relative(root, full)] : [];
  });
}
const all = files(src);
const inPhoneFolder = (path: string) => path.split("/").includes("phone");

/** Native files that may pick a phone screen. Each needs a `.web.tsx` partner. */
const seams = ["src/features/patients/components/dashboard/PatientHome.tsx", "src/features/patients/assistant/PatientAssistant.tsx"];

/** Plan 72: v1.0 files that serve phones and the website again (one file, no `.web.tsx` twin). Their
v1.0 hashes are the ones plan 69 pinned on the website twins, so phones match the website exactly. */
const v1Shared: Record<string, string> = {
  "src/features/patients/components/shell/PatientBottomNavigation.tsx": "73800a511adc21cfd3b3a1efb2f5dc72fde797f3",
  "src/features/patients/components/shell/PatientDashboardHeader.tsx": "27b51a9c7eb25854e5c2c469275e9625022b3b5e",
};

const importsPhone = (text: string) => /from\s+["'][^"']*\/phone(\/[^"']*)?["']/.test(text);

describe("native phone redesign stays off the website", () => {
  it("every seam has a .web.tsx partner", () => {
    for (const path of seams) {
      assert.ok(existsSync(join(root, path)), path);
      assert.ok(existsSync(join(root, path.replace(/\.tsx$/, ".web.tsx"))), `${path} needs a .web.tsx partner`);
    }
  });

  it("the patient bar and header are the v1.0 files on every platform (plan 72)", () => {
    for (const [path, sha] of Object.entries(v1Shared)) {
      assert.equal(createHash("sha1").update(readFileSync(join(root, path))).digest("hex"), sha, path);
      assert.ok(!existsSync(join(root, path.replace(/\.tsx$/, ".web.tsx"))), `${path} must not have a .web.tsx twin`);
    }
  });

  it("phones show the v1.0 patient Home while plan 69 is paused (plan 72)", () => {
    const native = read("src/features/patients/components/dashboard/PatientHome.tsx");
    assert.match(native, /export \{ PatientOverview as PatientHome \} from "\.\/PatientOverview";/);
    assert.ok(!importsPhone(native), "the native Home must not reach the parked phone home");
    const parked = "src/features/patients/phone/PatientHomePhone.tsx";
    assert.deepEqual(all.filter((p) => p !== parked && /from\s+["'][^"']*PatientHomePhone["']/.test(read(p))), [], "nothing renders the parked phone home");
  });

  it("only native seams import phone code; no .web file or v1.0 screen does", () => {
    const offenders = all.filter((p) => !inPhoneFolder(p) && !seams.includes(p) && importsPhone(read(p)));
    assert.deepEqual(offenders, []);
    const webFiles = all.filter((p) => /\.web\.tsx?$/.test(p));
    assert.ok(webFiles.length > 0);
    for (const p of webFiles) assert.ok(!importsPhone(read(p)), p);
  });

  it("the website seam re-exports the v1.0 Overview", () => {
    assert.match(
      read("src/features/patients/components/dashboard/PatientHome.web.tsx"),
      /export \{ PatientOverview as PatientHome \} from "\.\/PatientOverview";/,
    );
  });

  it("phone files take colours from tokens only", () => {
    const phone = all.filter(inPhoneFolder);
    assert.ok(phone.length > 0);
    for (const p of phone) {
      const text = read(p);
      assert.doesNotMatch(text, /#[0-9a-f]{3,8}\b/i, `${p} has a hex colour`);
      assert.doesNotMatch(text, /rgba?\(/i, `${p} has an rgb colour`);
    }
  });
});
