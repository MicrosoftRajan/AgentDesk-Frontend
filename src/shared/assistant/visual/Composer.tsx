import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, TextInput, View, type TextInputKeyPressEvent } from "react-native";

import { Icon, IconButton, Text } from "@/shared/components/ui";
import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";

import { PANEL_MESSAGE_MAX } from "../view-model";
import { useVoiceInput } from "../voice/useVoiceInput";
import { insertTranscript, VOICE_TEXT, type VoiceLanguage } from "../voice/voice-model";

/* Plan 71: the assistant's composer, shared by the staff and patient panels. A rounded glass box
whose border turns accent while focused. The text field grows from one line to about five, then
scrolls. Sending: return on phones; Enter on the web, with Shift+Enter for a new line. Send is a round
accent button: dimmed while empty, a spinner while a reply is on its way. The text lives in this
component's state only.

Plan 80: the mic records speech (tap to start, tap to stop, Cancel throws it away) when the server
says voice input is on; the transcript is added to the box as a draft and is never sent from here.
Otherwise (demo mode, a doctor, the service off) the mic keeps its "not available yet" note. */

const MIN_INPUT = 24;
const MAX_INPUT = 120;
const COUNT_FROM = 450;

type WebKeyEvent = TextInputKeyPressEvent["nativeEvent"] & { shiftKey?: boolean; isComposing?: boolean };

export function Composer({
  initialText = "",
  onSend,
  busy,
  autoFocus = false,
  voiceLanguage = "auto",
}: {
  /** Patient: what was typed on the Overview. Shown, never sent on its own. */
  initialText?: string;
  onSend: (text: string) => void;
  busy: boolean;
  autoFocus?: boolean;
  /** Plan 80: the speech-to-text language hint (voice-model.ts, voiceLanguage). */
  voiceLanguage?: VoiceLanguage;
}) {
  const [text, setText] = useState(initialText.slice(0, PANEL_MESSAGE_MAX));
  const [height, setHeight] = useState(MIN_INPUT);
  const [focused, setFocused] = useState(false);
  const [micNote, setMicNote] = useState(false);
  const placeholder = useThemeColor("text-tertiary");
  const canSend = text.trim().length > 0 && !busy;
  const voice = useVoiceInput({
    language: voiceLanguage,
    onTranscript: (said) => setText((current) => insertTranscript(current, said, PANEL_MESSAGE_MAX)),
  });
  const voiceOn = voice.phase === "idle" || voice.phase === "recording" || voice.phase === "transcribing";
  const voiceNote =
    voice.phase === "recording"
      ? { text: VOICE_TEXT.listening(voice.elapsedMs), tone: "info" as const }
      : voice.phase === "transcribing"
        ? { text: VOICE_TEXT.working, tone: "info" as const }
        : voice.note;

  const send = () => {
    if (!canSend) return;
    onSend(text);
    setText("");
    setHeight(MIN_INPUT);
    voice.clearNote();
  };

  const edit = (next: string) => {
    setText(next);
    // The "check the text" reminder has done its job once the user edits.
    if (voice.note?.tone === "info") voice.clearNote();
  };

  const onKeyPress = (e: TextInputKeyPressEvent) => {
    if (Platform.OS !== "web") return;
    const key = e.nativeEvent as WebKeyEvent;
    if (key.key === "Enter" && !key.shiftKey && !key.isComposing) {
      e.preventDefault();
      send();
    }
  };

  return (
    <View
      className={cn(
        "gap-1.5 rounded-2xl border bg-surface/90 p-2 native:corner-squircle web:transition",
        focused ? "border-accent" : "border-border",
      )}
    >
      {micNote && !voiceOn ? (
        <Text variant="caption" className="px-2 pt-1" accessibilityLiveRegion="polite">
          Voice input is not available yet. Please type your request.
        </Text>
      ) : null}
      {voiceOn && voiceNote ? (
        <Text variant="caption" tone={voiceNote.tone === "error" ? "danger" : "secondary"} className="px-2 pt-1" accessibilityLiveRegion="polite">
          {voiceNote.text}
        </Text>
      ) : null}
      <View className="flex-row items-end gap-1.5">
        {voice.phase === "idle" ? (
          <IconButton accessibilityLabel="Voice input: start recording" variant="ghost" size="sm" icon={<Icon name="mic" tone="secondary" />} onPress={voice.start} />
        ) : voice.phase === "recording" ? (
          <>
            <IconButton accessibilityLabel="Stop recording" variant="soft" size="sm" icon={<Icon name="mic" tone="accent" />} onPress={voice.stop} />
            <IconButton accessibilityLabel="Cancel recording" variant="ghost" size="sm" icon={<Icon name="close" tone="secondary" />} onPress={voice.cancel} />
          </>
        ) : voice.phase === "transcribing" ? (
          <View className="size-9 items-center justify-center" accessibilityLabel="Turning speech into text" accessibilityState={{ busy: true }}>
            <ActivityIndicator size="small" color={placeholder} />
          </View>
        ) : (
          <IconButton
            accessibilityLabel="Voice input (not available yet)"
            variant="ghost"
            size="sm"
            icon={<Icon name="mic" tone="tertiary" />}
            onPress={() => setMicNote(true)}
          />
        )}
        <View className="min-h-9 flex-1 justify-center py-1.5">
          <TextInput
            accessibilityLabel="Message AgentDesk AI"
            value={text}
            onChangeText={edit}
            maxLength={PANEL_MESSAGE_MAX}
            placeholder="Type in English, हिंदी or Hinglish"
            placeholderTextColor={placeholder}
            multiline
            scrollEnabled={height >= MAX_INPUT}
            onContentSizeChange={(e) => setHeight(Math.min(MAX_INPUT, Math.max(MIN_INPUT, e.nativeEvent.contentSize.height)))}
            returnKeyType="send"
            submitBehavior="submit"
            onSubmitEditing={Platform.OS === "web" ? undefined : send}
            onKeyPress={onKeyPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoFocus={autoFocus}
            autoComplete="off"
            autoCorrect={false}
            textAlignVertical="top"
            style={{ height }}
            className="p-0 font-inter text-body-sm text-text web:outline-none"
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !canSend, busy }}
          disabled={!canSend}
          onPress={send}
          hitSlop={4}
          className={cn(
            "size-9 items-center justify-center rounded-full web:transition",
            canSend ? "bg-accent web:hover:opacity-90 active:opacity-80" : "bg-surface-secondary",
            "web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
          )}
        >
          {busy ? <ActivityIndicator size="small" color={placeholder} /> : <Icon name="send" size="sm" tone={canSend ? "onAccent" : "tertiary"} />}
        </Pressable>
      </View>
      {text.length >= COUNT_FROM ? (
        <Text variant="caption" tone="tertiary" className="self-end px-2">
          {text.length}/{PANEL_MESSAGE_MAX}
        </Text>
      ) : null}
    </View>
  );
}
