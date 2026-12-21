import { View } from "react-native";

import { startersFrom } from "@/shared/assistant/starters";
import { AssistantHeader, AssistantNotice } from "@/shared/assistant/visual/AssistantHeader";
import { AssistantBubble, AssistantThread, MessageRow, UserBubble } from "@/shared/assistant/visual/AssistantThread";
import { AssistantWelcome } from "@/shared/assistant/visual/AssistantWelcome";
import { Composer } from "@/shared/assistant/visual/Composer";
import { voiceLanguage } from "@/shared/assistant/voice/voice-model";

import type { AssistantEvent, AssistantSession, Message, PreviewView } from "../../assistant/view-model";
import type { FrontDeskRole } from "../../nav";
import { ActionPreview, ChoiceList, PatientResults, SlotSuggestions, SubmittedCard } from "./MessageBodies";

/* The AgentDesk AI screen (plan 36d; redesigned by plan 71). It renders a session from props (plan
70e §1): the demo mount passes the sample engine's conversation, the live mount the server's. Either
way book, reschedule and cancel become pending requests for an admin, and the typed text stays in
memory. It sits on the animated gradient, so its own background is transparent. The conversation is
a centred column (760 px at most, full width on phones), and everything readable is on a translucent
surface card, so text keeps the theme's normal contrast.
Layout: header → the welcome (centred logo, greeting, "Try asking" cards) or the messages → the
safety line → the composer. The pieces are shared with the patient assistant (shared/assistant/visual). */

type Dispatch = (event: AssistantEvent) => void;

type PreviewFree = (preview: PreviewView) => boolean | null;

function Bubble({
  message,
  showAvatar,
  active,
  role,
  dispatch,
  previewFree,
  onNavigate,
}: {
  message: Message;
  showAvatar: boolean;
  active: boolean;
  role: FrontDeskRole;
  dispatch: Dispatch;
  previewFree: PreviewFree;
  onNavigate?: () => void;
}) {
  const b = message.body;
  if (message.from === "staff") return <UserBubble text={b.type === "text" ? b.text : ""} />;
  return (
    <AssistantBubble text={b.text} error={b.type === "error"} showAvatar={showAvatar}>
      {b.type === "choices" ? <ChoiceList messageId={message.id} choices={b.choices} active={active} dispatch={dispatch} /> : null}
      {b.type === "slots" ? (
        <SlotSuggestions messageId={message.id} doctorId={b.doctorId} date={b.date} slots={b.slots} active={active} dispatch={dispatch} />
      ) : null}
      {b.type === "patients" ? <PatientResults patients={b.patients} /> : null}
      {b.type === "preview" ? <ActionPreview messageId={message.id} preview={b.preview} active={active} free={previewFree(b.preview)} dispatch={dispatch} /> : null}
      {b.type === "submitted" ? <SubmittedCard requestId={b.requestId} role={role} onOpen={onNavigate} /> : null}
    </AssistantBubble>
  );
}

export type AssistantPanelProps = {
  role: FrontDeskRole;
  session: AssistantSession;
  onClose: () => void;
  /** Called before following a link out of the assistant (the full-screen layer closes). */
  onNavigate?: () => void;
  autoFocus: boolean;
};

export function AssistantPanel({ role, session, onClose, onNavigate, autoFocus }: AssistantPanelProps) {
  const { conversation, dispatch, notice, busy } = session;
  const messages = conversation.messages;
  const empty = messages.length === 0;
  const send = (text: string) => dispatch({ type: "text", text });

  return (
    <View className="w-full max-w-[760px] flex-1 gap-3 self-center px-4 pb-3 pt-3" accessibilityLabel="AgentDesk AI">
      <AssistantHeader badge={notice.badge} onClose={onClose} />

      <AssistantThread
        empty={empty}
        busy={busy}
        messageCount={messages.length}
        welcome={<AssistantWelcome intro={session.intro} starters={startersFrom(session.starters, session.suggestions)} disabled={busy} onPick={send} />}
      >
        {messages.map((m, i) => (
          <MessageRow key={m.id}>
            <Bubble
              message={m}
              showAvatar={i === 0 || messages[i - 1]!.from !== "assistant"}
              active={m.id === conversation.activeId && !busy}
              role={role}
              dispatch={dispatch}
              previewFree={session.previewFree}
              onNavigate={onNavigate}
            />
          </MessageRow>
        ))}
      </AssistantThread>

      <AssistantNotice text={notice.banner} />
      <Composer onSend={send} autoFocus={autoFocus} busy={busy} voiceLanguage={voiceLanguage(conversation.language, conversation.messages.length > 0)} />
    </View>
  );
}
