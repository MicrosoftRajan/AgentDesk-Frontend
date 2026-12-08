import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Badge, Button, Chip, Icon, Text, Textarea } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { clinicNow } from "../../../patients/lib/clinic-time";
import { previewStillFree, type AssistantEvent, type Choice, type PatientCard, type Preview } from "../../assistant/engine";
import { dayLabel, timeLabel } from "../../assistant/replies";
import type { Slot, StaffRole } from "../../demo/types";
import { useNow } from "../../hooks/useNow";
import { useStaffDemoState } from "../../hooks/useStaffDemo";
import { KIND_LABELS } from "../../lib/approvals";
import { REASON_MAX } from "../../lib/requests";
import { staffPaths } from "../../paths";

/* The pieces inside AgentDesk AI replies (plan 36d). Buttons work only on the latest question
(`active`); older ones stay visible but disabled, and the engine ignores them as well. */

type Dispatch = (event: AssistantEvent) => void;

/** Translucent card over the assistant's animated gradient; text keeps its normal contrast. */
const GLASS_CARD = "rounded-lg border border-border bg-surface/90 native:corner-squircle";

export function ChoiceList({ messageId, choices, active, dispatch }: { messageId: string; choices: Choice[]; active: boolean; dispatch: Dispatch }) {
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

export function SlotSuggestions({
  messageId,
  doctorId,
  date,
  slots,
  active,
  dispatch,
}: {
  messageId: string;
  doctorId: string;
  date: string;
  slots: Slot[];
  active: boolean;
  dispatch: Dispatch;
}) {
  if (slots.length === 0) return null;
  const groups = [
    { label: "Morning", slots: slots.filter((s) => s.startTime < "12:00") },
    { label: "Afternoon", slots: slots.filter((s) => s.startTime >= "12:00") },
  ].filter((g) => g.slots.length > 0);
  return (
    <View className="gap-2">
      {groups.map((g) => (
        <View key={g.label} className="gap-1.5">
          <Text variant="caption">{g.label}</Text>
          <View className="flex-row flex-wrap gap-2">
            {g.slots.map((s) => (
              <Chip
                key={s.startTime}
                size="sm"
                label={timeLabel(s.startTime)}
                disabled={!active}
                onPress={() =>
                  dispatch({ type: "pick", messageId, pick: { field: "slot", doctorId, date, time: s.startTime }, label: timeLabel(s.startTime) })
                }
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export function PatientResults({ patients }: { patients: PatientCard[] }) {
  return (
    <View className="gap-2">
      {patients.map((p) => (
        <View key={p.patientId} className={cn("gap-1.5 p-3", GLASS_CARD)}>
          <Text variant="label">{p.name}</Text>
          <Text variant="caption">Born {p.dateOfBirth}</Text>
          {p.visits.length > 0 ? (
            p.visits.map((v) => (
              <View key={v.visitId} className="flex-row items-center gap-1.5">
                <Icon name="calendar" size="sm" tone="secondary" />
                <Text variant="body-sm" tone="secondary" className="flex-1">
                  {v.label}
                </Text>
              </View>
            ))
          ) : (
            <Text variant="body-sm" tone="secondary">
              No upcoming visits.
            </Text>
          )}
        </View>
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

export function ActionPreview({ messageId, preview, active, dispatch }: { messageId: string; preview: Preview; active: boolean; dispatch: Dispatch }) {
  const state = useStaffDemoState();
  const now = useNow(30_000);
  const today = clinicNow(now).date;
  const [reason, setReason] = useState(preview.reason ?? "");
  const free = state ? previewStillFree(state, preview, now) : null;
  const when = (s: { date: string; startTime: string }) => `${dayLabel("en", s.date, today)} · ${timeLabel(s.startTime)}`;

  return (
    <View className={cn("gap-2 p-3", GLASS_CARD)}>
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="label">{KIND_LABELS[preview.kind]} request</Text>
        <Badge label="Draft · not sent" tone="neutral" />
      </View>
      <Row label="Patient" value={preview.patientName} />
      <Row label="Doctor" value={preview.doctorName} />
      {preview.current ? <Row label={preview.kind === "cancel" ? "Visit" : "Now"} value={when(preview.current)} /> : null}
      {preview.requested ? <Row label={preview.kind === "book" ? "Asked for" : "Move to"} value={when(preview.requested)} /> : null}
      {free !== null && active ? (
        <Badge label={free ? "Still free" : "No longer free"} tone={free ? "success" : "danger"} />
      ) : null}
      {active ? (
        <>
          <Textarea
            label="Reason (optional)"
            value={reason}
            onChangeText={setReason}
            maxLength={REASON_MAX}
            showCount
            autoComplete="off"
          />
          <View className="flex-row flex-wrap gap-2">
            <Button
              title="Send for approval"
              size="sm"
              disabled={free === false}
              onPress={() => dispatch({ type: "submit", messageId, reason })}
            />
            <Button title="Change" size="sm" variant="outline" onPress={() => dispatch({ type: "edit", messageId })} />
            <Button title="Discard" size="sm" variant="text" onPress={() => dispatch({ type: "discard", messageId })} />
          </View>
        </>
      ) : null}
    </View>
  );
}

export function SubmittedCard({ requestId, role, onOpen }: { requestId: string; role: StaffRole; onOpen?: () => void }) {
  return (
    <View className="flex-row flex-wrap items-center gap-2">
      <Badge label="Pending approval" tone="warning" />
      <Button
        title="View request"
        size="sm"
        variant="outline"
        onPress={() => {
          onOpen?.();
          router.push(role === "admin" ? staffPaths.approval(requestId) : staffPaths.request(requestId));
        }}
      />
    </View>
  );
}
