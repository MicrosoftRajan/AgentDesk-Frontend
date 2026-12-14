/* Phone navigation (plan 68, phase 3): native stacks on phones, unchanged browser history on the
website. Run with `npm test`. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { patientNav } from "../src/features/patients/nav.ts";
import { navFor } from "../src/features/staff/nav.ts";
import { isTabRoute, workspaceHome } from "../src/shared/lib/workspace-routes.ts";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("workspace routes", () => {
  it("finds the workspace home of every nav destination", () => {
    for (const item of patientNav) assert.equal(workspaceHome(item.href), "/patient", item.href);
    for (const role of ["admin", "receptionist", "doctor"] as const) {
      for (const item of navFor(role, true)) assert.equal(workspaceHome(item.href), `/staff/${role}`, item.href);
    }
    assert.equal(workspaceHome("/patient/doctors?q=a"), "/patient");
    assert.equal(workspaceHome("/sign-in"), null);
    assert.equal(workspaceHome("/patients"), null);
  });

  it("every nav destination is a tab screen, and details are not", () => {
    const check = (home: string, dir: string, hrefs: string[]) => {
      const names = (readdirSync(join(root, dir), { recursive: true }) as string[])
        .filter((f) => f.endsWith(".tsx") && !f.includes("_layout"))
        .map((f) => f.replace(/\.tsx$/, ""));
      assert.equal(names.filter((n) => isTabRoute(n, home, hrefs)).length, hrefs.length, home);
      for (const n of names.filter((n) => n.includes("[") || n.endsWith("new"))) assert.equal(isTabRoute(n, home, hrefs), false, n);
    };
    check("/patient", "src/app/patient", patientNav.map((i) => i.href));
    for (const role of ["admin", "receptionist", "doctor"] as const) {
      check(`/staff/${role}`, `src/app/staff/${role}`, navFor(role, true).map((i) => i.href));
    }
  });
});

describe("phone and website navigation", () => {
  it("the website keeps push, replace and a plain Slot", () => {
    const web = read("src/shared/lib/navigate.web.ts");
    assert.match(web, /openTab\(href: Href\): void \{\s*router\.push\(href\);\s*\}/);
    assert.match(web, /returnTo\(href: Href\): void \{\s*router\.replace\(href\);\s*\}/);
    assert.match(web, /updateFilters\(href: Href\): void \{\s*router\.replace\(href\);\s*\}/);
    assert.match(read("src/shared/components/nav/WorkspaceOutlet.web.tsx"), /return <Slot \/>;/);
    assert.doesNotMatch(read("src/shared/hooks/useScreenReturn.web.ts"), /useFocusEffect|onReturn\(/);
  });

  it("staff tabs still ask before leaving unsaved work", () => {
    for (const path of [
      "src/features/staff/components/shell/StaffBottomNav.tsx",
      "src/shared/components/nav/FloatingTabBar.tsx",
      "src/shared/components/nav/NavMoreMenu.tsx",
      "src/shared/components/nav/PillNavbar.tsx",
    ]) {
      const opens = read(path).match(/openTab\(/g)?.length ?? 0;
      assert.ok(opens > 0, path);
      assert.equal(read(path).match(/guardedNavigate\(\(\) => openTab\(/g)?.length, opens, path);
    }
  });

  it("covered phone screens ignore live events and catch up on return", () => {
    assert.match(read("src/shared/live/LiveProvider.tsx"), /event\.type === type && !away\.current/);
    for (const path of [
      "src/shared/hooks/useRemoteData.ts",
      "src/features/staff/hooks/useSections.ts",
      "src/features/appointments/hooks/useAppointments.ts",
      "src/features/appointments/hooks/useFavourites.ts",
    ]) {
      assert.match(read(path), /useScreenReturn\([\w.]+\);/, path);
    }
  });
});
