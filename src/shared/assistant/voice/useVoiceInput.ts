import {
  AudioQuality,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
  type RecordingStatus,
} from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";

import { fetchAsrStatus, transcribe } from "@/shared/api/asr";
import { ApiError } from "@/shared/api/client";

import { discardRecording } from "./discard-recording";
import { uploadType, VOICE_MAX_SECONDS, VOICE_TEXT, voiceErrorText, type VoiceLanguage } from "./voice-model";

/* Plan 80: the assistant mic. Tap to record (at most 60 s), tap again to stop; the server turns the
recording into text, which goes into the message box as a draft. It is never sent from here.

Privacy (AGENTS.md): the recording lives in the app's cache folder (phones) or a blob: URL (web)
only until it has been uploaded or cancelled, then it is deleted in a `finally`. The transcript is
handed to the composer and kept nowhere else. Nothing about the audio, the transcript or the file
path is logged. Demo mode never offers voice input. */

const DEMO = __DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1";

/** Mono, 16 kHz AAC: Whisper's own rate, about 0.25 MB a minute. Phones write MP4 (.m4a); the web
records WebM/Opus where it can, else the browser's own type (Safari: MP4). */
const RECORDING: RecordingOptions = {
  extension: ".m4a",
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  android: { outputFormat: "mpeg4", audioEncoder: "aac" },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM },
  web: { mimeType: "audio/webm", bitsPerSecond: 32000 },
};

export type VoicePhase = "checking" | "unavailable" | "idle" | "recording" | "transcribing";
export type VoiceNote = { text: string; tone: "info" | "error" };

export type VoiceInput = {
  phase: VoicePhase;
  /** Milliseconds recorded so far (while recording). */
  elapsedMs: number;
  /** A caption for the composer, or null. */
  note: VoiceNote | null;
  start: () => void;
  stop: () => void;
  cancel: () => void;
  clearNote: () => void;
};

const allowRecording = (on: boolean) => setAudioModeAsync({ allowsRecording: on, playsInSilentMode: true }).catch(() => undefined);

export function useVoiceInput({ language, onTranscript }: { language: VoiceLanguage; onTranscript: (text: string) => void }): VoiceInput {
  const [phase, setPhase] = useState<VoicePhase>(DEMO ? "unavailable" : "checking");
  const [note, setNote] = useState<VoiceNote | null>(null);

  // Read inside callbacks without re-creating them.
  const phaseRef = useRef(phase);
  const session = useRef(0);
  const mounted = useRef(true);
  const languageRef = useRef(language);
  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => {
    languageRef.current = language;
    onTranscriptRef.current = onTranscript;
  });

  const move = useCallback((next: VoicePhase) => {
    phaseRef.current = next;
    if (mounted.current) setPhase(next);
  }, []);

  // Upload, then hand the text to the composer. Always deletes the recording.
  const finish = useCallback(
    async (uri: string | null, id: number) => {
      try {
        if (!uri) throw new Error("no recording");
        const blob = await (await fetch(uri)).blob();
        const type = uploadType(blob.type, Platform.OS === "web" ? "web" : "native");
        if (!type) {
          if (id === session.current && mounted.current) setNote({ text: voiceErrorText("UNSUPPORTED_FILE_TYPE", 415), tone: "error" });
          return;
        }
        const result = await transcribe({ body: blob, type }, languageRef.current);
        if (id !== session.current || !mounted.current) return;
        if (!result.transcript.trim()) {
          setNote({ text: VOICE_TEXT.empty, tone: "error" });
          return;
        }
        onTranscriptRef.current(result.transcript);
        setNote({ text: result.flags.possibleRepetition ? VOICE_TEXT.repeated : VOICE_TEXT.review, tone: "info" });
      } catch (error) {
        if (id !== session.current || !mounted.current) return;
        setNote({ text: error instanceof ApiError ? voiceErrorText(error.code, error.status) : VOICE_TEXT.cantRecord, tone: "error" });
      } finally {
        discardRecording(uri);
        void allowRecording(false);
        if (id === session.current) move("idle");
      }
    },
    [move],
  );

  // The recorder also stops by itself at the 60 s cap: then this status event finishes the job.
  const recorderRef = useRef<ReturnType<typeof useAudioRecorder> | null>(null);
  const onStatus = useCallback(
    (status: RecordingStatus) => {
      if (!status.isFinished || phaseRef.current !== "recording") return;
      move("transcribing");
      void finish(status.url ?? recorderRef.current?.uri ?? null, session.current);
    },
    [finish, move],
  );
  const recorder = useAudioRecorder(RECORDING, onStatus);
  useEffect(() => {
    recorderRef.current = recorder;
  }, [recorder]);
  const recorderState = useAudioRecorderState(recorder, 250);

  // Is voice input on for this account? Asked once per mount; any failure counts as "no".
  useEffect(() => {
    mounted.current = true;
    if (DEMO) return;
    let live = true;
    fetchAsrStatus()
      .then((s) => live && move(s.available ? "idle" : "unavailable"))
      .catch(() => live && move("unavailable"));
    return () => {
      live = false;
    };
  }, [move]);

  const cancel = useCallback(() => {
    if (phaseRef.current !== "recording") return;
    session.current += 1; // any result still on its way is ignored
    move("idle");
    const r = recorderRef.current;
    void (async () => {
      try {
        await r?.stop();
      } catch {
        // Already stopped or released.
      }
      discardRecording(r?.uri ?? null);
      void allowRecording(false);
    })();
    if (mounted.current) setNote(null);
  }, [move]);

  const start = useCallback(() => {
    if (phaseRef.current !== "idle") return;
    setNote(null);
    void (async () => {
      const permission = await requestRecordingPermissionsAsync().catch(() => null);
      if (!permission?.granted) {
        if (mounted.current) setNote({ text: VOICE_TEXT.permission, tone: "error" });
        return;
      }
      if (phaseRef.current !== "idle" || !mounted.current) return;
      try {
        await allowRecording(true);
        await recorder.prepareToRecordAsync();
        session.current += 1;
        move("recording");
        recorder.record({ forDuration: VOICE_MAX_SECONDS });
      } catch {
        void allowRecording(false);
        move("idle");
        if (mounted.current) setNote({ text: VOICE_TEXT.cantRecord, tone: "error" });
      }
    })();
  }, [move, recorder]);

  const stop = useCallback(() => {
    if (phaseRef.current !== "recording") return;
    move("transcribing");
    const id = session.current;
    void (async () => {
      try {
        await recorder.stop();
      } catch {
        // finish() reports the missing file.
      }
      await finish(recorder.uri, id);
    })();
  }, [finish, move, recorder]);

  // Leaving the app or closing the panel throws an unfinished recording away.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") cancel();
    });
    return () => sub.remove();
  }, [cancel]);
  useEffect(
    () => () => {
      cancel();
      mounted.current = false;
    },
    [cancel],
  );

  const clearNote = useCallback(() => setNote(null), []);

  return { phase, elapsedMs: recorderState.durationMillis, note, start, stop, cancel, clearNote };
}
