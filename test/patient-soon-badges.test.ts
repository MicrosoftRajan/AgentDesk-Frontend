/// <reference types="node" />
/* Plan 50: "Coming soon" stays only on patient features with no backend. Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { patientNav } from "../src/features/patients/nav.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("patient 'Coming soon' badges (plan 50)", () => {
  it("only Payments is still marked soon in the navigation", () => {
    assert.deepEqual(patientNav.filter((i) => i.soon).map((i) => i.key), ["payments"]);
    for (const key of ["records", "prescriptions", "notifications"]) {
      assert.ok(patientNav.find((i) => i.key === key && !i.soon), key);
    }
  });

  it("the dashboard tiles drop the badge on Records and Prescriptions and keep it on Payments", () => {
    const src = read("src/features/patients/components/dashboard/PatientOverview.tsx");
    const tile = (key: string) => src.slice(src.indexOf(`key: "${key}"`), src.indexOf("onPress", src.indexOf(`key: "${key}"`)));
    assert.doesNotMatch(tile("records"), /soon/);
    assert.doesNotMatch(tile("prescriptions"), /soon/);
    assert.match(tile("payments"), /soon: true/);
  });

  it("screens without a backend still say so", () => {
    for (const route of ["src/app/patient/assistant.tsx", "src/app/patient/payments.tsx", "src/app/patient/info.tsx"]) {
      assert.match(read(route), /stage="soon"/, route);
    }
    assert.match(read("src/features/patients/components/dashboard/AgentDeskAISection.tsx"), /label="Coming soon"/);
  });
});
