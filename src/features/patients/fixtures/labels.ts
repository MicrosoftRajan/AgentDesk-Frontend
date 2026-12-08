/* Development demo mode only (plan 33): the sample wording for success messages. Loaded only by
fixtures/index.ts inside the literal dev + flag guard, so production bundles never contain it. */
export const SAMPLE_TEXT = {
  booked: "Sample visit booked.",
  rescheduled: "Sample visit rescheduled.",
  cancelled: "Sample visit cancelled.",
} as const;

export type SampleTextKey = keyof typeof SAMPLE_TEXT;
