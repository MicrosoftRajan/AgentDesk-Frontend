import type { DemoPayment } from "./types";

/* Fictional payment history (plan 31). NOT transactions: no gateway, no state, references are
DEMO-*, and the status is never "Paid" or "Successful". */
export const demoPayments: DemoPayment[] = [
  {
    id: "demo-pay-1",
    sample: true,
    description: "Consultation fee (example)",
    amount: 500,
    currency: "INR",
    displayDate: "2026-10-29",
    displayStatus: "Example only",
    paymentMethodLabel: "UPI (example)",
    reference: "DEMO-0001",
  },
  {
    id: "demo-pay-2",
    sample: true,
    description: "Lab test (example)",
    amount: 850,
    currency: "INR",
    displayDate: "2026-10-29",
    displayStatus: "Example only",
    paymentMethodLabel: "Card (example)",
    reference: "DEMO-0002",
  },
  {
    id: "demo-pay-3",
    sample: true,
    description: "Consultation fee (example)",
    amount: 500,
    currency: "INR",
    displayDate: "2026-09-14",
    displayStatus: "Example only",
    paymentMethodLabel: "Cash at desk (example)",
    reference: "DEMO-0003",
  },
  {
    id: "demo-pay-4",
    sample: true,
    description: "Health check package (example)",
    amount: 1500,
    currency: "INR",
    displayDate: "2026-07-18",
    displayStatus: "Example only",
    paymentMethodLabel: "UPI (example)",
    reference: "DEMO-0004",
  },
];
