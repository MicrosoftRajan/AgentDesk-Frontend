import { demoMedicalRecords } from "./medical-records";
import { demoNotifications } from "./notifications";
import { demoPayments } from "./payments";
import { demoPrescriptions } from "./prescriptions";
import type { DemoData } from "./types";

/* All demo data in one object. Only `./index.ts` loads this file, inside a dev-only branch,
so a production bundle never contains it (plan 31). The marker lets the build check prove that. */
export const DEMO_FIXTURE_MARKER = "agentdesk-demo-fixture-v1";

export const demoData: DemoData = {
  notifications: demoNotifications,
  medicalRecords: demoMedicalRecords,
  prescriptions: demoPrescriptions,
  payments: demoPayments,
};
