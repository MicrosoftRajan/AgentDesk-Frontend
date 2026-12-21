/* Plan 80: the pure parts of voice input, tested in test/voice-model.test.ts. No React, no audio. */

/** The assistant's conversation languages (shared/assistant/view-model.ts). */
type ConversationLanguage = "en" | "hi" | "hinglish";

export type VoiceLanguage = "auto" | "en" | "hi";

/** The server's limit (ASR_MAX_SECONDS default). The recorder stops by itself at this length. */
export const VOICE_MAX_SECONDS = 60;

/** Content-Types the server accepts (plan 79, audio-signature.ts), without parameters. */
const ACCEPTED = new Set(["audio/wav", "audio/x-wav", "audio/wave", "audio/vnd.wave", "audio/mp4", "audio/m4a", "audio/x-m4a", "audio/webm", "audio/ogg"]);

/** Phones record AAC in MP4 (.m4a). */
export const NATIVE_RECORDING_TYPE = "audio/mp4";

/**
 * The language hint for the server. Stage 8 of plan 79: a known language gives the same text as
 * "auto", about a second sooner. Hinglish is sent as Hindi. Before the first message the language
 * isn't known yet, so "auto".
 */
export function voiceLanguage(conversation: ConversationLanguage, hasMessages: boolean): VoiceLanguage {
  if (!hasMessages) return "auto";
  return conversation === "en" ? "en" : "hi";
}

/**
 * The Content-Type to upload with. Phones: always MP4 (our own recording settings). Web: the
 * recorded Blob's own type (e.g. `audio/webm;codecs=opus`), kept with its parameters, or null when the
 * browser produced something the server won't take; then nothing is sent.
 */
export function uploadType(blobType: string, platform: "web" | "native"): string | null {
  if (platform === "native") return NATIVE_RECORDING_TYPE;
  const base = blobType.split(";")[0]!.trim().toLowerCase();
  return ACCEPTED.has(base) ? blobType.trim() : null;
}

/** Adds the transcript after anything already typed (one space between), cut at the box's limit. */
export function insertTranscript(current: string, transcript: string, max: number): string {
  const said = transcript.trim();
  if (!said) return current.slice(0, max);
  const before = current.replace(/\s+$/, "");
  return (before ? `${before} ${said}` : said).slice(0, max);
}

/** "0:07", "1:00". */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export const VOICE_TEXT = {
  listening: (ms: number) => `Listening… ${formatElapsed(ms)}. Tap the mic to stop.`,
  working: "Turning speech into text…",
  review: "Check the text before sending.",
  repeated: "Some words may be repeated. Please check the text before sending.",
  empty: "Didn't catch that. Please try again.",
  permission: "Allow microphone access in Settings to use voice input.",
  cantRecord: "Couldn't start recording. Please try again.",
} as const;

/** A short, friendly caption for a failed transcription. Unknown codes get a safe default. */
export function voiceErrorText(code: string, status: number): string {
  switch (code) {
    case "ASR_BUSY":
      return "Voice input is busy. Please try again in a moment.";
    case "ASR_TIMEOUT":
      return "That took too long. Please try a shorter recording.";
    case "ASR_UNAVAILABLE":
    case "NETWORK":
      return "Voice input isn't reachable right now. Please type your request.";
    case "RATE_LIMITED":
      return "Too many recordings. Please wait a minute.";
    case "AUDIO_TOO_LONG":
      return "That recording is too long. Please keep it under a minute.";
    case "AUDIO_TOO_SHORT":
    case "AUDIO_SILENT":
    case "AUDIO_EMPTY":
      return VOICE_TEXT.empty;
    case "AUDIO_UNREADABLE":
    case "FILE_MISMATCH":
    case "UNSUPPORTED_FILE_TYPE":
    case "PAYLOAD_TOO_LARGE":
    case "ASR_FAILED":
      return "Couldn't use that recording. Please try again.";
    case "AI_SURFACE_NOT_AVAILABLE":
      return "Voice input isn't available for this account.";
    default:
      return status === 401 ? "Your session has ended. Please sign in again." : "Couldn't use that recording. Please try again.";
  }
}
