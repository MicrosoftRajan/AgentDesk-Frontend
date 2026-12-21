import { View } from "react-native";

import { Badge, Button, Chip, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";
import type { LivePreview } from "@/shared/assistant/live/adapter";
import { startersFrom } from "@/shared/assistant/starters";
import type { AssistantEvent, Choice, Message } from "@/shared/assistant/view-model";
import { AssistantHeader, AssistantNotice } from "@/shared/assistant/visual/AssistantHeader";
import { AssistantBubble, AssistantThread, MessageRow, UserBubble } from "@/shared/assistant/visual/AssistantThread";
import { AssistantWelcome } from "@/shared/assistant/visual/AssistantWelcome";
import { Composer } from "@/shared/assistant/visual/Composer";
import { voiceLanguage } from "@/shared/assistant/voice/voice-model";

import { clinicNow, formatDay, formatTime } from "../lib/clinic-time";
import type { PatientAssistant } from "./usePatientAssistant";

/* Plan 70g (Q1): the patient's AgentDesk AI conversation, in the same look as the staff assistant:
translucent cards over the animated gradient, a centred 760 px column, choice chips, a draft card and
the composer. Plan 71: the header, welcome, thread and composer are the pieces shared with the staff
panel (shared/assistant/visual). This one speaks to a patient about their own visits, and its
draft's Confirm opens the appointment API's own confirm step. Every sentence about records is the
server's reply; the app adds only fixed labels. */

const GLASS_CARD = "rounded-xl border border-border bg-surface/90 native:corner-squircle";

type Dispatch = (event: AssistantEvent) => void;

const DRAFT_TITLE = { book: "New visit", reschedule: "Move visit", cancel: "Cancel visit" } as const;

function ChoiceChips({ messageId, choices, active, dispatch }: { messageId: string; choices: Choice[]; active: boolean; dispatch: Dispatch }) {
  if (choices.length === 0) return null;
  return (
    <View className="flex-row flex-wrap gap-2">
      {choices.map((c, i) => (
        <Chip
          key={`${i}-${c.label}`}
          size="sm"
          label={c.label}
          disabled={!active}
          onPress={() => dispatch({ type: "pick", messageId, pick: c.pick, label: c.label })}
        />
      ))}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row gap-2">
      <Text variant="body-sm" tone="secondary" className="w-24">
        {label}
      </Text>
      <Text variant="body-sm" className="flex-1">
        {value}
      </Text>
    </View>
  );
}

/** A draft: what would change, and Confirm (the appointment API's own step), Change or Discard. */
function DraftCard({ messageId, preview, active, dispatch }: { messageId: string; preview: LivePreview; active: boolean; dispatch: Dispatch }) {
  const today = clinicNow(new Date()).date;
  const when = (s: { date: string; startTime: string }) => `${formatDay(s.date, today)} · ${formatTime(s.startTime)}`;
  return (
    <View className={cn("gap-2 p-3", GLASS_CARD)}>
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="label">{DRAFT_TITLE[preview.kind]}</Text>
        <Badge label="Draft · not saved" tone="neutral" />
      </View>
      <Row label="Doctor" value={preview.doctorName} />
      {preview.current ? <Row label="Visit" value={when(preview.current)} /> : null}
      {preview.requested ? <Row label={preview.kind === "book" ? "Time" : "Move to"} value={when(preview.requested)} /> : null}
      {active ? (
        <View className="flex-row flex-wrap gap-2">
          <Button title="Confirm" size="sm" onPress={() => dispatch({ type: "submit", messageId })} />
          <Button title="Change" size="sm" variant="outline" onPress={() => dispatch({ type: "edit", messageId })} />
          <Button title="Discard" size="sm" variant="text" onPress={() => dispatch({ type: "discard", messageId })} />
        </View>
      ) : null}
    </View>
  );
}

function Bubble({ message, showAvatar, active, dispatch }: { message: Message<LivePreview>; showAvatar: boolean; active: boolean; dispatch: Dispatch }) {
  const b = message.body;
  // The person typing (the session names every user "staff"; here it is the patient).
  if (message.from === "staff") return <UserBubble text={b.type === "text" ? b.text : ""} />;
  return (
    <AssistantBubble text={b.text} error={b.type === "error"} showAvatar={showAvatar}>
      {b.type === "choices" ? <ChoiceChips messageId={message.id} choices={b.choices} active={active} dispatch={dispatch} /> : null}
      {b.type === "preview" ? <DraftCard messageId={message.id} preview={b.preview} active={active} dispatch={dispatch} /> : null}
    </AssistantBubble>
  );
}

export function PatientAssistantPanel({ assistant, prompt }: { assistant: PatientAssistant; prompt: string }) {
  const { conversation, dispatch, notice, busy, confirming } = assistant;
  const messages = conversation.messages as Message<LivePreview>[];
  const empty = messages.length === 0;
  // While the confirm sheet or dialog is open, nothing else in the conversation reacts.
  const waiting = busy || confirming !== null;
  const send = (text: string) => dispatch({ type: "text", text });

  return (
    <View className="w-full max-w-[760px] flex-1 gap-3 self-center px-4 pb-3 pt-3" accessibilityLabel="AgentDesk AI">
      <AssistantHeader badge={notice.badge} />

      <AssistantThread
        empty={empty}
        busy={busy}
        messageCount={messages.length}
        welcome={<AssistantWelcome intro={assistant.intro} starters={startersFrom(assistant.starters, assistant.suggestions)} disabled={waiting} onPick={send} />}
      >
        {messages.map((m, i) => (
          <MessageRow key={m.id}>
            <Bubble
              message={m}
              showAvatar={i === 0 || messages[i - 1]!.from !== "assistant"}
              active={m.id === conversation.activeId && !waiting}
              dispatch={dispatch}
            />
          </MessageRow>
        ))}
      </AssistantThread>

      <AssistantNotice text={notice.banner} />
      <Composer initialText={prompt} onSend={send} busy={waiting} voiceLanguage={voiceLanguage(conversation.language, !empty)} />
    </View>
  );
}
