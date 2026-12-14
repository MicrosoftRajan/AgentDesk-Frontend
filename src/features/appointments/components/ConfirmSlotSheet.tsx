import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { BottomSheet, Button, Chip, Icon, Text, Textarea } from "@/shared/components/ui";
import { ApiError, type ApiSlotAlternative } from "@/shared/api/client";

import { toRemoteError } from "@/shared/hooks/useRemoteData";
import { formatDay, formatTime } from "@/features/patients/lib/clinic-time";

import type { AppointmentView, DoctorView, Slot } from "../api/appointments";
import { toStartTime } from "../lib/booking";

export type ConfirmSlotSheetProps = {
  mode: "book" | "reschedule";
  doctor: Pick<DoctorView, "fullName" | "specialization">;
  date: string;
  today: string;
  slot: Slot | null;
  /** The visit being moved (reschedule only). */
  from?: { date: string; startTime: string };
  onClose: () => void;
  /** Sends the change. Resolves with the saved appointment, or throws ApiError. */
  submit: (input: { startTime: string; reason?: string }) => Promise<AppointmentView>;
  onDone: (appointment: AppointmentView) => void;
  /** The chosen time was taken by someone else: refresh the slot grid. */
  onSlotTaken: () => void;
  /** "staff" (plan 35b): front-desk wording, shows the patient, never offers patient profile setup. */
  audience?: "patient" | "staff";
  patientName?: string;
};

/**
 * Confirms a booking or a move. Nothing is said to have happened until the server confirms.
 * If the time was just taken, the server's alternative times are offered for one-tap rebooking.
 */
export function ConfirmSlotSheet(props: ConfirmSlotSheetProps) {
  const { mode, doctor, date, today, slot, from, onClose, submit, onDone, onSlotTaken, audience = "patient", patientName } = props;
  const staff = audience === "staff";
  const [chosen, setChosen] = useState<ApiSlotAlternative | null>(slot);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; needsProfile?: boolean } | null>(null);
  const [alternatives, setAlternatives] = useState<ApiSlotAlternative[]>([]);

  // Plan 77: reset while rendering when the input changes (React’s documented pattern), not in an effect after paint.
  const [prevSlot, setPrevSlot] = useState(slot);
  if (slot !== prevSlot) {
    setPrevSlot(slot);
    setChosen(slot);
    setError(null);
    setAlternatives([]);
  }

  const close = () => {
    if (busy) return;
    setReason("");
    onClose();
  };

  const confirm = async () => {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await submit({ startTime: toStartTime(chosen.startTime), reason: mode === "book" ? reason : undefined });
      setReason("");
      onDone(saved);
    } catch (e) {
      if (e instanceof ApiError && e.code === "SLOT_NOT_AVAILABLE") {
        setAlternatives(e.alternatives);
        setError({
          message: e.alternatives.length
            ? "That time was just taken. Pick one of these free times instead:"
            : "That time was just taken, and there are no other free times on this day.",
        });
        onSlotTaken();
      } else {
        const r = toRemoteError(e);
        setError({ message: r.message, needsProfile: !staff && r.kind === "needsProfile" });
      }
    } finally {
      setBusy(false);
    }
  };

  const when = chosen ? `${formatDay(date, today)} · ${formatTime(chosen.startTime)}` : "";

  return (
    <BottomSheet
      visible={slot !== null}
      onClose={close}
      title={staff ? (mode === "book" ? "Confirm booking" : "Confirm new time") : mode === "book" ? "Confirm your visit" : "Move your visit"}
      footer={
        error?.needsProfile ? (
          <Button
            title="Set up profile"
            onPress={() => {
              onClose();
              router.push("/patient/setup");
            }}
          />
        ) : (
          <Button
            title={mode === "book" ? "Confirm booking" : staff ? "Move appointment" : "Move visit"}
            loading={busy}
            disabled={!chosen || (error !== null && alternatives.length > 0 && chosen === slot)}
            onPress={() => void confirm()}
          />
        )
      }
    >
      <View className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
        {staff && patientName ? (
          <View className="flex-row items-center gap-2">
            <Icon name="user" size="sm" tone="secondary" />
            <Text variant="label" numberOfLines={1} className="flex-1">
              {patientName}
            </Text>
          </View>
        ) : null}
        <Text variant="label" className="font-inter-semibold">
          {doctor.fullName}
        </Text>
        <Text variant="body-sm" tone="secondary">
          {doctor.specialization}
        </Text>
        {from ? (
          <View className="flex-row items-center gap-2">
            <Icon name="calendar" size="sm" tone="secondary" />
            <Text variant="body-sm" tone="secondary" className="line-through">
              {`${formatDay(from.date, today)} · ${formatTime(from.startTime)}`}
            </Text>
          </View>
        ) : null}
        <View className="flex-row items-center gap-2">
          <Icon name="calendar" size="sm" tone="accent" />
          <Text variant="label">{when}</Text>
          <Text variant="caption">India time</Text>
        </View>
      </View>

      {mode === "book" ? (
        <Textarea
          label="Reason for visit (optional)"
          placeholder={staff ? "What the patient said, for the doctor" : "A few words for the doctor"}
          value={reason}
          onChangeText={setReason}
          maxLength={500}
          showCount
          disabled={busy}
        />
      ) : null}

      {error ? (
        <View className="gap-3">
          <Text accessibilityLiveRegion="polite" variant="body-sm" tone="danger">
            {error.message}
          </Text>
          {alternatives.length > 0 ? (
            <View className="flex-row flex-wrap gap-2">
              {alternatives.map((alt) => (
                <Chip
                  key={alt.startTime}
                  label={formatTime(alt.startTime)}
                  size="sm"
                  selected={chosen?.startTime === alt.startTime}
                  onPress={() => setChosen(alt)}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </BottomSheet>
  );
}
