/// <reference types="node" />
/* Plan 80: voice input in the assistant composer. Pure helpers, plus static checks on the hook and
the composer (this repo's tests have no React renderer). Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
  formatElapsed,
  insertTranscript,
  NATIVE_RECORDING_TYPE,
  uploadType,
  VOICE_MAX_SECONDS,
  VOICE_TEXT,
  voiceErrorText,
  voiceLanguage,
} from "../src/shared/assistant/voice/voice-model.ts";

const SRC = join(import.meta.dirname, "../src");
const read = (f: string) => readFileSync(join(SRC, f), "utf8");

describe("voice input helpers (plan 80)", () => {
  it("sends a language hint only once the conversation's language is known", () => {
    assert.equal(voiceLanguage("en", false), "auto");
    assert.equal(voiceLanguage("hi", false), "auto");
    assert.equal(voiceLanguage("en", true), "en");
    assert.equal(voiceLanguage("hi", true), "hi");
    assert.equal(voiceLanguage("hinglish", true), "hi");
  });

  it("uploads phones' recordings as MP4 and the browser's own accepted type", () => {
    assert.equal(uploadType("", "native"), NATIVE_RECORDING_TYPE);
    assert.equal(uploadType("audio/webm;codecs=opus", "web"), "audio/webm;codecs=opus");
    assert.equal(uploadType("audio/mp4", "web"), "audio/mp4");
    assert.equal(uploadType("Audio/Ogg; codecs=opus", "web"), "Audio/Ogg; codecs=opus");
    assert.equal(uploadType("video/webm", "web"), null);
    assert.equal(uploadType("", "web"), null);
    assert.equal(uploadType("application/octet-stream", "web"), null);
  });

  it("adds the transcript after typed text, within the box's limit", () => {
    assert.equal(insertTranscript("", "  hello  ", 600), "hello");
    assert.equal(insertTranscript("Book for ", "Asha tomorrow", 600), "Book for Asha tomorrow");
    assert.equal(insertTranscript("typed", "", 600), "typed");
    assert.equal(insertTranscript("abc", "defgh", 6), "abc de");
    assert.equal(insertTranscript("x".repeat(10), "more", 8), "x".repeat(8));
  });

  it("shows elapsed time as m:ss and caps recordings at the server's 60 s", () => {
    assert.equal(formatElapsed(0), "0:00");
    assert.equal(formatElapsed(7_900), "0:07");
    assert.equal(formatElapsed(60_000), "1:00");
    assert.equal(VOICE_MAX_SECONDS, 60);
    assert.match(VOICE_TEXT.listening(12_000), /0:12/);
  });

  it("maps every plan 79 error code to a short caption, with a safe default", () => {
    const codes = [
      "ASR_BUSY",
      "ASR_TIMEOUT",
      "ASR_UNAVAILABLE",
      "NETWORK",
      "RATE_LIMITED",
      "AUDIO_TOO_LONG",
      "AUDIO_TOO_SHORT",
      "AUDIO_SILENT",
      "AUDIO_EMPTY",
      "AUDIO_UNREADABLE",
      "FILE_MISMATCH",
      "UNSUPPORTED_FILE_TYPE",
      "PAYLOAD_TOO_LARGE",
      "ASR_FAILED",
      "AI_SURFACE_NOT_AVAILABLE",
      "SOMETHING_NEW",
    ];
    for (const code of codes) {
      const text = voiceErrorText(code, 500);
      assert.ok(text.length > 0 && text.length < 90, code);
      assert.doesNotMatch(text, /whisper|ffmpeg|server error|stack/i, code);
    }
    assert.match(voiceErrorText("ASR_BUSY", 503), /busy/);
    assert.match(voiceErrorText("ASR_TIMEOUT", 504), /shorter/);
    assert.match(voiceErrorText("UNAUTHENTICATED", 401), /sign in/);
  });
});

describe("voice input wiring (plan 80, static checks)", () => {
  const hook = read("shared/assistant/voice/useVoiceInput.ts");
  const composer = read("shared/assistant/visual/Composer.tsx");
  const files = [
    "shared/api/asr.ts",
    "shared/assistant/voice/useVoiceInput.ts",
    "shared/assistant/voice/voice-model.ts",
    "shared/assistant/voice/discard-recording.ts",
    "shared/assistant/voice/discard-recording.web.ts",
    "shared/assistant/visual/Composer.tsx",
  ];

  it("never logs or stores audio or transcripts", () => {
    for (const f of files) {
      const src = read(f);
      assert.doesNotMatch(src, /console\./, `${f}: no console`);
      assert.doesNotMatch(src, /AsyncStorage|SecureStore|localStorage|sessionStorage/, `${f}: nothing stored on the device`);
    }
  });

  it("deletes the recording in a finally and on cancel, and is off in demo mode", () => {
    assert.match(hook, /finally \{\s*discardRecording\(uri\);/);
    assert.match(hook, /discardRecording\(r\?\.uri \?\? null\)/);
    assert.match(hook, /const DEMO = __DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1";/);
    assert.match(hook, /useState<VoicePhase>\(DEMO \? "unavailable" : "checking"\)/);
    assert.match(hook, /record\(\{ forDuration: VOICE_MAX_SECONDS \}\)/);
    assert.match(hook, /AppState\.addEventListener\("change"/);
  });

  it("puts the transcript in the box and never sends it by itself", () => {
    assert.match(composer, /onTranscript: \(said\) => setText\(\(current\) => insertTranscript\(current, said, PANEL_MESSAGE_MAX\)\)/);
    // onSend is called from send() only, which the user triggers.
    assert.equal(composer.match(/onSend\(/g)?.length, 1);
    assert.match(composer, /const send = \(\) => \{\s*if \(!canSend\) return;\s*onSend\(text\);/);
    // The fallback mic and its note are unchanged.
    assert.match(composer, /accessibilityLabel="Voice input \(not available yet\)"/);
  });

  it("only the two assistant panels pass a language hint", () => {
    assert.match(read("features/staff/components/assistant/AssistantPanel.tsx"), /voiceLanguage=\{voiceLanguage\(conversation\.language, conversation\.messages\.length > 0\)\}/);
    assert.match(read("features/patients/assistant/PatientAssistantPanel.tsx"), /voiceLanguage=\{voiceLanguage\(conversation\.language, !empty\)\}/);
  });
});
