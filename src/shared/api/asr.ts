import { authedRequest, query } from "./authed";
import type { RequestFile } from "./client";

/* Plan 80: speech-to-text through the server (plan 79, `/api/v1/asr`). The app never talks to the
speech service itself. The audio goes up once and is not kept; the transcript comes back as a draft
for the user to read and edit. Nothing here stores or logs either. */

export type AsrLanguage = "auto" | "en" | "hi";

export type AsrResult = {
  transcript: string;
  language: string;
  durationMs: number;
  flags: { possibleRepetition: boolean };
  reviewRequired: true;
};

export function fetchAsrStatus(): Promise<{ available: boolean }> {
  return authedRequest<{ available: boolean }>("/api/v1/asr/status");
}

export function transcribe(file: RequestFile, language: AsrLanguage): Promise<AsrResult> {
  return authedRequest<AsrResult>(`/api/v1/asr/transcribe${query({ language })}`, { method: "POST", file });
}
