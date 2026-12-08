import { useEffect, useRef, useState } from "react";
import { ScrollView, TextInput, View, type ScrollViewInstance } from "react-native";

import { Badge, Chip, Icon, IconButton, Text } from "@/shared/components/ui";
import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";

import { suggestions, type AssistantEvent, type Conversation, type Message } from "../../assistant/engine";
import { MESSAGE_MAX } from "../../assistant/normalize";
import { reply } from "../../assistant/replies";
import type { StaffRole } from "../../demo/types";
import { useNow } from "../../hooks/useNow";
import { useStaffDemoState } from "../../hooks/useStaffDemo";
import { SparkleBadge } from "./AssistantGradient";
import { ActionPreview, ChoiceList, PatientResults, SlotSuggestions, SubmittedCard } from "./MessageBodies";

/* The AgentDesk AI screen (plan 36d). Sample data only: there is no AI model behind it, and book,
reschedule and cancel become pending requests for an admin. The typed text stays in memory.
It sits on the animated gradient, so its own background is transparent. The conversation is a
centred column (760 px at most, full width on phones), and everything readable is on a
translucent surface card, so text keeps the theme's normal contrast. */

/** Translucent card over the gradient. */
const GLASS = "border border-border bg-surface/90";

type Dispatch = (event: AssistantEvent) => void;

function Bubble({ message, active, role, dispatch, onNavigate }: { message: Message; active: boolean; role: StaffRole; dispatch: Dispatch; onNavigate?: () => void }) {
  const b = message.body;
  if (message.from === "staff") {
    return (
      <View className="max-w-[85%] self-end rounded-lg rounded-br-sm bg-accent-soft px-3.5 py-2.5">
        <Text variant="body-sm">{b.type === "text" ? b.text : ""}</Text>
      </View>
    );
  }
  return (
    <View className="max-w-[95%] gap-2 self-start">
      <View className={cn("rounded-lg rounded-bl-sm px-3.5 py-2.5", b.type === "error" ? "border border-border bg-danger-soft" : GLASS)}>
        <Text variant="body-sm">{b.text}</Text>
      </View>
      {b.type === "choices" ? <ChoiceList messageId={message.id} choices={b.choices} active={active} dispatch={dispatch} /> : null}
      {b.type === "slots" ? (
        <SlotSuggestions messageId={message.id} doctorId={b.doctorId} date={b.date} slots={b.slots} active={active} dispatch={dispatch} />
      ) : null}
      {b.type === "patients" ? <PatientResults patients={b.patients} /> : null}
      {b.type === "preview" ? <ActionPreview messageId={message.id} preview={b.preview} active={active} dispatch={dispatch} /> : null}
      {b.type === "submitted" ? <SubmittedCard requestId={b.requestId} role={role} onOpen={onNavigate} /> : null}
    </View>
  );
}

function Composer({ onSend, autoFocus }: { onSend: (text: string) => void; autoFocus: boolean }) {
  const [text, setText] = useState("");
  const [micNote, setMicNote] = useState(false);
  const placeholder = useThemeColor("text-tertiary");
  const send = () => {
    if (text.trim().length === 0) return;
    onSend(text);
    setText("");
  };
  return (
    <View className={cn("gap-1.5 rounded-xl p-2.5 native:corner-squircle", GLASS)}>
      {micNote ? (
        <Text variant="caption" accessibilityLiveRegion="polite">
          Voice input is not available yet. Please type your request.
        </Text>
      ) : null}
      <View className="flex-row items-center gap-2">
        <IconButton
          accessibilityLabel="Voice input (not available yet)"
          variant="ghost"
          size="sm"
          icon={<Icon name="mic" tone="tertiary" />}
          onPress={() => setMicNote(true)}
        />
        <View className="h-11 flex-1 justify-center rounded-md border border-border bg-surface px-3 native:corner-squircle">
          <TextInput
            accessibilityLabel="Message AgentDesk AI"
            value={text}
            onChangeText={setText}
            maxLength={MESSAGE_MAX}
            placeholder="Type in English, हिंदी or Hinglish"
            placeholderTextColor={placeholder}
            returnKeyType="send"
            submitBehavior="submit"
            onSubmitEditing={send}
            autoFocus={autoFocus}
            autoComplete="off"
            autoCorrect={false}
            className="h-full font-inter text-body-sm text-text web:outline-none"
          />
        </View>
        <IconButton
          accessibilityLabel="Send"
          variant="soft"
          size="sm"
          disabled={text.trim().length === 0}
          icon={<Icon name="send" tone="accent" />}
          onPress={send}
        />
      </View>
    </View>
  );
}

export type AssistantPanelProps = {
  role: StaffRole;
  conversation: Conversation;
  dispatch: Dispatch;
  onClose: () => void;
  /** Called before following a link out of the assistant (the full-screen layer closes). */
  onNavigate?: () => void;
  autoFocus: boolean;
};

export function AssistantPanel({ role, conversation, dispatch, onClose, onNavigate, autoFocus }: AssistantPanelProps) {
  const state = useStaffDemoState();
  const now = useNow(60_000);
  const scroll = useRef<ScrollViewInstance>(null);
  const lang = conversation.language;
  const empty = conversation.messages.length === 0;

  useEffect(() => {
    scroll.current?.scrollToEnd({ animated: true });
  }, [conversation.messages.length]);

  return (
    <View className="w-full max-w-[760px] flex-1 gap-3 self-center px-4 pb-3 pt-3" accessibilityLabel="AgentDesk AI">
      <View className={cn("h-14 flex-row items-center gap-1.5 rounded-xl pl-3.5 pr-2 native:corner-squircle", GLASS)}>
        <SparkleBadge />
        <Text variant="body" accessibilityRole="header" className="shrink font-inter-semibold" numberOfLines={1}>
          AgentDesk AI
        </Text>
        {/* The badge never shrinks, so it stays on one line on a 390 px phone; the title truncates first. */}
        <View className="shrink-0">
          <Badge label="Sample data" tone="info" />
        </View>
        <View className="ml-auto shrink-0 flex-row items-center gap-1">
          <IconButton
            accessibilityLabel="Start a new conversation"
            variant="ghost"
            size="sm"
            disabled={empty}
            icon={<Icon name="refresh" tone="secondary" />}
            onPress={() => dispatch({ type: "clear" })}
          />
          <IconButton accessibilityLabel="Close AgentDesk AI" variant="ghost" size="sm" icon={<Icon name="close" tone="secondary" />} onPress={onClose} />
        </View>
      </View>

      <View className={cn("flex-row gap-2 rounded-lg px-4 py-2.5", GLASS)} accessibilityRole="summary">
        <Icon name="info" size="sm" tone="info" />
        <Text variant="caption" className="flex-1">
          Preview with sample data. No AI model is connected. Booking, reschedule and cancellation become requests that an admin must approve.
        </Text>
      </View>

      <ScrollView ref={scroll} className="flex-1" contentContainerClassName="gap-3 py-2" keyboardShouldPersistTaps="handled">
        {empty ? (
          <View className="gap-3">
            <View className={cn("self-start rounded-lg rounded-bl-sm px-3.5 py-2.5", GLASS)}>
              <Text variant="body-sm">{reply(lang, "help")}</Text>
            </View>
            {state ? (
              <View className="flex-row flex-wrap gap-2">
                {suggestions(state, now, lang).map((s) => (
                  <Chip key={s} size="sm" label={s} onPress={() => dispatch({ type: "text", text: s })} />
                ))}
              </View>
            ) : null}
          </View>
        ) : (
          conversation.messages.map((m) => (
            <Bubble key={m.id} message={m} active={m.id === conversation.activeId} role={role} dispatch={dispatch} onNavigate={onNavigate} />
          ))
        )}
      </ScrollView>

      <Composer onSend={(text) => dispatch({ type: "text", text })} autoFocus={autoFocus} />
    </View>
  );
}
