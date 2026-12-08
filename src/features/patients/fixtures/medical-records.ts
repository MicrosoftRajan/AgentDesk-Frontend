import type { DemoMedicalRecord } from "./types";

/* Fictional record metadata (plan 31). No names, no results, no files: `fileName` is a label
only and the screen offers no download. */
export const demoMedicalRecords: DemoMedicalRecord[] = [
  {
    id: "demo-rec-1",
    sample: true,
    title: "Complete blood count (sample)",
    category: "blood-test",
    description: "Example of how a lab report entry will be listed. Contains no results.",
    recordDate: "2026-10-29",
    status: "Sample",
    fileName: "sample-cbc-report.pdf",
  },
  {
    id: "demo-rec-2",
    sample: true,
    title: "General health check (sample)",
    category: "general-health",
    description: "Placeholder for an annual health check summary.",
    recordDate: "2026-09-14",
    status: "Sample",
  },
  {
    id: "demo-rec-3",
    sample: true,
    title: "Chest X-ray (sample)",
    category: "diagnostic",
    description: "Example diagnostic report entry. No image or findings are attached.",
    recordDate: "2026-08-02",
    status: "Sample",
    fileName: "sample-xray.pdf",
  },
  {
    id: "demo-rec-4",
    sample: true,
    title: "Consultation summary (sample)",
    category: "consultation-summary",
    description: "Example of a visit summary entry. Not linked to any real visit.",
    recordDate: "2026-07-18",
    status: "Sample",
  },
];
