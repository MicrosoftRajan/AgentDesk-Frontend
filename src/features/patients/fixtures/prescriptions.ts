import type { DemoPrescription } from "./types";

/* Fictional prescriptions (plan 31). No prescriber, no doses, no advice: the notes are
placeholder text so the layout can be shown. */
export const demoPrescriptions: DemoPrescription[] = [
  {
    id: "demo-rx-1",
    sample: true,
    displayTitle: "Sample prescription A",
    prescribedDate: "2026-10-29",
    prescriberLabel: "Not issued by a clinician — sample",
    medicines: [
      { genericName: "Paracetamol", note: "Example instruction text — not medical advice." },
      { genericName: "Cetirizine", note: "Example instruction text — not medical advice." },
    ],
    status: "Sample",
  },
  {
    id: "demo-rx-2",
    sample: true,
    displayTitle: "Sample prescription B",
    prescribedDate: "2026-09-14",
    prescriberLabel: "Not issued by a clinician — sample",
    medicines: [{ genericName: "Vitamin D3", note: "Example instruction text — not medical advice." }],
    status: "Sample",
  },
  {
    id: "demo-rx-3",
    sample: true,
    displayTitle: "Sample prescription C",
    prescribedDate: "2026-07-18",
    prescriberLabel: "Not issued by a clinician — sample",
    medicines: [
      { genericName: "Oral rehydration salts", note: "Example instruction text — not medical advice." },
    ],
    status: "Sample",
  },
];
