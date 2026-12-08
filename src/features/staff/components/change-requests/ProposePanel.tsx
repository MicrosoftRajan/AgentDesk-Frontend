import { useState } from "react";
import { View } from "react-native";

import { Button, Card, Chip, Modal, Skeleton, Text, Textarea, useToast } from "@/shared/components/ui";

import { DateStrip } from "../../../appointments/components/DateStrip";
import { bookingDates, MAX_DAYS_AHEAD } from "../../../appointments/lib/booking";
import { formatTime, formatVisit } from "../../../patients/lib/clinic-time";
import { proposeChange, type ChangeRequestDetail, type Slot } from "../../api/change-requests";
import { useChangeRequestOptions } from "../../hooks/useChangeRequests";
import { changeRequestErrorMessage, isStale } from "../../lib/change-requests";
import { SectionError } from "../SectionCard";
import { TimeBox } from "../TimeBox";
import { InlineError } from "./ChangeRequestParts";

const PAGE = 14;
const MAX_NOTE = 500;

type Pick = { doctorId: string; doctorName: string; specialization: string; date: string; slot: Slot };

/**
 * Plan 55c: the admin picks a day, then a free time with the same doctor or an eligible replacement.
 * Every free time comes from GET /change-requests/:id/options (the server's availability rules,
 * held proposals included). Sending holds the slot and asks the patient; nothing moves until they accept.
 */
export function ProposePanel({
  request,
  today,
  onProposed,
  onClose,
  onStale,
}: {
  request: ChangeRequestDetail;
  today: string;
  onProposed: () => void;
  onClose: () => void;
  /** The request changed elsewhere: refetch it. */
  onStale: () => void;
}) {
  const toast = useToast();
  const [count, setCount] = useState(PAGE);
  const [date, setDate] = useState(request.appointment.date >= today ? request.appointment.date : today);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = useChangeRequestOptions(request.id, date);
  const dates = bookingDates(today, count);

  const choose = (d: string) => {
    setDate(d);
    setPicked(null);
    setError(null);
  };

  const send = async () => {
    if (!picked || busy) return;
    setBusy(true);
    setError(null);
    try {
      await proposeChange(request.id, { doctorId: picked.doctorId, date: picked.date, startTime: picked.slot.startTime.slice(0, 5), note });
      toast({ message: "Proposal sent to the patient", tone: "success" });
      setPicked(null);
      onProposed();
    } catch (e) {
      setPicked(null);
      setError(changeRequestErrorMessage(e));
      options.refresh();
      if (isStale(e)) onStale();
    } finally {
      setBusy(false);
    }
  };

  const groups =
    options.status === "ready"
      ? [
          { title: "Same doctor, another time", entries: [options.data.original] },
          { title: "Other doctors, same specialization", entries: options.data.replacements },
        ]
      : [];
  const nothingFree =
    options.status === "ready" && options.data.original.slots.length === 0 && options.data.replacements.every((r) => r.slots.length === 0);

  return (
    <Card tone="outline" padding="lg" className="gap-5">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="label">Propose a change</Text>
          <Text variant="body-sm" tone="secondary">
            Choose a free time. The patient is asked to accept; the visit stays as it is until they do.
          </Text>
        </View>
        <Button title="Close" variant="text" size="sm" disabled={busy} onPress={onClose} />
      </View>

      <DateStrip
        dates={dates}
        selected={date}
        today={today}
        onSelect={choose}
        onMore={count <= MAX_DAYS_AHEAD ? () => setCount((c) => c + PAGE) : undefined}
      />

      {error ? <InlineError message={error} /> : null}

      {options.status === "loading" ? (
        <View className="gap-3">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-9 w-full rounded-full" />
        </View>
      ) : options.status === "error" ? (
        <SectionError error={options.error} onRetry={options.reload} />
      ) : nothingFree ? (
        <Text variant="body-sm" tone="secondary">
          No free times on this day for this doctor or a replacement. Try another day.
        </Text>
      ) : (
        groups.map((g) =>
          g.entries.length === 0 ? null : (
            <View key={g.title} className="gap-4">
              <Text variant="label" tone="secondary">
                {g.title}
              </Text>
              {g.entries.map(({ doctor, slots }) => (
                <View key={doctor.id} className="gap-2">
                  <Text variant="body-sm" className="font-inter-medium">
                    {`${doctor.fullName} · ${doctor.specialization}`}
                  </Text>
                  {slots.length === 0 ? (
                    <Text variant="caption">No free times</Text>
                  ) : (
                    <View className="flex-row flex-wrap gap-2">
                      {slots.map((slot) => (
                        <Chip
                          key={slot.startTime}
                          size="sm"
                          label={formatTime(slot.startTime)}
                          disabled={busy}
                          onPress={() => {
                            setNote("");
                            setPicked({ doctorId: doctor.id, doctorName: doctor.fullName, specialization: doctor.specialization, date, slot });
                          }}
                        />
                      ))}
                    </View>
                  )}
                </View>
              ))}
            </View>
          ),
        )
      )}

      <Modal
        visible={picked !== null}
        onClose={() => !busy && setPicked(null)}
        dismissible={false}
        title="Send this proposal to the patient?"
        description="The time is held for the patient. The visit moves only when they accept."
        actions={
          <>
            <Button title="Back" variant="text" size="md" disabled={busy} onPress={() => setPicked(null)} />
            <Button title="Send to patient" size="md" loading={busy} onPress={() => void send()} />
          </>
        }
      >
        {picked ? (
          <View className="gap-4">
            <View className="flex-row flex-wrap gap-3">
              <TimeBox
                label="Now"
                value={`${request.doctor.fullName}\n${formatVisit(request.appointment.date, request.appointment.startTime, today)}`}
              />
              <TimeBox
                label="Proposed"
                accent
                value={`${picked.doctorName}\n${formatVisit(picked.date, picked.slot.startTime, today)} – ${formatTime(picked.slot.endTime)}`}
              />
            </View>
            <Textarea
              label="Note (optional)"
              hint="For the clinic's records. Not sent to the patient."
              value={note}
              onChangeText={setNote}
              maxLength={MAX_NOTE}
              showCount
              disabled={busy}
            />
          </View>
        ) : null}
      </Modal>
    </Card>
  );
}
