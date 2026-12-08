/* Shapes for development-only demo data (plan 31). Only for screens with no backend yet:
notifications, medical records, prescriptions, payments. Never doctors, patients, free times,
appointments, or activity — those always come from the API (AGENTS.md). Every record carries
`sample: true` so nothing can pass it off as real. */

export type DemoNotificationCategory = "reminder" | "profile" | "announcement" | "prescription" | "report";

export type DemoNotification = {
  id: string;
  sample: true;
  title: string;
  message: string;
  category: DemoNotificationCategory;
  /** ISO 8601 timestamp, fixed around FIXTURE_DATE. */
  createdAt: string;
  isRead: boolean;
};

export type DemoMedicalRecordCategory = "blood-test" | "general-health" | "diagnostic" | "consultation-summary";

export type DemoMedicalRecord = {
  id: string;
  sample: true;
  title: string;
  category: DemoMedicalRecordCategory;
  description: string;
  /** YYYY-MM-DD */
  recordDate: string;
  status: "Sample";
  /** A display name only. There is no file behind it and no download. */
  fileName?: string;
};

export type DemoMedicine = {
  genericName: string;
  /** Placeholder text, never dosing advice. */
  note: string;
};

export type DemoPrescription = {
  id: string;
  sample: true;
  displayTitle: string;
  /** YYYY-MM-DD */
  prescribedDate: string;
  /** No prescriber: a made-up doctor name would invent a doctor (AGENTS.md). */
  prescriberLabel: "Not issued by a clinician — sample";
  medicines: DemoMedicine[];
  status: "Sample";
};

export type DemoPayment = {
  id: string;
  sample: true;
  description: string;
  amount: number;
  currency: "INR";
  /** YYYY-MM-DD */
  displayDate: string;
  /** Never "Paid" or "Successful": these are not transactions. */
  displayStatus: "Example only";
  paymentMethodLabel: string;
  /** Always starts with "DEMO-". */
  reference: string;
};

export type DemoData = {
  notifications: DemoNotification[];
  medicalRecords: DemoMedicalRecord[];
  prescriptions: DemoPrescription[];
  payments: DemoPayment[];
};
