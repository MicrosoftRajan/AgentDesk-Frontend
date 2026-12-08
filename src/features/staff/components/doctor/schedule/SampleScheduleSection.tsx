import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";

import { Badge, Button, Icon, Input, Modal, Select, Text, Textarea, useToast } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatDay, formatLongDate, formatVisit } from "../../../../patients/lib/clinic-time";
import { layoutFor } from "../../../../patients/lib/layout";
import { doctorDemo } from "../../../demo";
import { sampleSlots, type Refusal } from "../../../demo/rules";
import { currentDaysOff, REASON_MAX, visitsNeedingAttention } from "../../../demo/schedule-rules";
import type { SampleDayOff, WeeklyBlock } from "../../../demo/types";
import { useDoctorDemoState, sampleSelfDoctorId } from "../../../hooks/useDoctorDemo";
import { useNow } from "../../../hooks/useNow";
import { clinicDay } from "../../../lib/dashboard";
import { doctorPaths } from "../../../paths";
import { DateRangeSheet } from "../../DateRangeSheet";
import { SectionCard } from "../../SectionCard";
import { MonthCalendar } from "./MonthCalendar";
import { TimeChips } from "./TimeChips";
import { WeeklyHoursList } from "./WeeklyHoursList";

const WEEKDAY_OPTIONS = [
  { label: "Monday", value: "1" },
  { label: "Tuesday", value: "2" },
  { label: "Wednesday", value: "3" },
  { label: "Thursday", value: "4" },
  { label: "Friday", value: "5" },
  { label: "Saturday", value: "6" },
  { label: "Sunday", value: "0" },
] as const;

type HoursDraft = { mode: "add" } | { mode: "edit"; from: WeeklyBlock };

/**
 * Demo mode only (plan 38e, decision 2): a sample weekly-hours and days-off editor for the sample
 * doctor. Every change goes to the in-memory Doctor sample store and is never sent to the server.
 * Sample free times react to the edits. Existing sample visits are never moved by an edit; any
 * that now fall outside the hours or on a day off are listed, linking to the sample visit.
 */
export function SampleScheduleSection() {
  const state = useDoctorDemoState();
  const now = useNow(30_000);
  const toast = useToast();
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const today = clinicDay(now).today;
  const [date, setDate] = useState(today);
  const [hoursDraft, setHoursDraft] = useState<HoursDraft | null>(null);
  const [removingHours, setRemovingHours] = useState<WeeklyBlock | null>(null);
  const [pickingDates, setPickingDates] = useState(false);
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [removingOff, setRemovingOff] = useState<SampleDayOff | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") || !state) return null;
  const doctor = state.doctors.find((d) => d.id === sampleSelfDoctorId(state));
  if (!doctor) return null;

  const blocks = state.hours[doctor.id] ?? [];
  const days = [0, 1, 2, 3, 4, 5, 6]
    .map((dayOfWeek) => ({
      dayOfWeek,
      blocks: blocks.filter((b) => b.weekday === dayOfWeek).map((b) => ({ startTime: b.start, endTime: b.end, slotDurationMinutes: doctor.slotMinutes })),
    }))
    .filter((d) => d.blocks.length > 0);
  const offs = currentDaysOff(state, doctor.id, now);
  const allOffs = state.daysOff?.[doctor.id] ?? [];
  const isOff = (d: string) => allOffs.some((o) => o.startDate <= d && d <= o.endDate);
  const slots = sampleSlots(state, doctor.id, date, now);
  const attention = visitsNeedingAttention(state, doctor.id, now);
  const patientName = (id: string) => state.patients.find((p) => p.id === id)?.fullName ?? "Sample patient";
  const done = (r: { ok: true } | Refusal, message: string) => {
    if (r.ok) {
      setError(null);
      toast({ message, tone: "success" });
      return true;
    }
    setError(r.message);
    return false;
  };
  const blockOf = (dayOfWeek: number, startTime: string) => blocks.find((b) => b.weekday === dayOfWeek && b.start === startTime);

  return (
    <View className="gap-4">
      <View
        accessible
        accessibilityRole="summary"
        accessibilityLabel="Sample schedule. Edits change only sample data and are never sent to the server."
        className="flex-row gap-3 rounded-lg border border-border bg-surface-secondary p-4 native:corner-squircle"
      >
        <Icon name="info" tone="info" />
        <View className="flex-1 gap-0.5">
          <Text variant="label">Sample schedule · {doctor.fullName}</Text>
          <Text variant="body-sm" tone="secondary">
            Edits here change only sample hours, days off and sample free times. Nothing is sent to the server, and everything resets
            when the app reloads.
          </Text>
        </View>
      </View>

      {error ? (
        <View accessibilityRole="alert" className="flex-row gap-3 rounded-lg border border-danger bg-danger-soft p-4 native:corner-squircle">
          <Icon name="alert" tone="danger" />
          <Text variant="body-sm" className="flex-1">
            {error}
          </Text>
        </View>
      ) : null}

      <View className={cn("gap-6", !phone && "flex-row items-start")}>
        <View className="min-w-0 flex-1 gap-6">
          <SectionCard title="Sample weekly hours" subtitle={`${doctor.slotMinutes}-min slots · India time`}>
            <WeeklyHoursList
              days={days}
              actions={(dayOfWeek, b) => {
                const block = blockOf(dayOfWeek, b.startTime);
                if (!block) return null;
                return (
                  <View className="flex-row">
                    <Button title="Edit" variant="text" size="sm" onPress={() => setHoursDraft({ mode: "edit", from: block })} />
                    <Button title="Remove" variant="text-danger" size="sm" onPress={() => setRemovingHours(block)} />
                  </View>
                );
              }}
            />
            <View className="border-t border-border px-5 py-3">
              <Button title="Add hours" variant="outline" size="sm" className="self-start" onPress={() => setHoursDraft({ mode: "add" })} />
            </View>
          </SectionCard>

          <SectionCard title="Sample days off" subtitle="Leave and unavailable days, with a reason">
            {offs.length === 0 ? (
              <Text variant="body-sm" tone="secondary" className="p-5">
                No upcoming sample days off.
              </Text>
            ) : (
              <View accessibilityRole="list">
                {offs.map((o, i) => (
                  <View key={o.id} className={cn("flex-row items-center gap-3 px-5 py-3", i > 0 && "border-t border-border")}>
                    <View className="min-w-0 flex-1 gap-0.5">
                      <Text variant="body-sm" className="font-inter-medium">
                        {o.startDate === o.endDate ? formatDay(o.startDate, today) : `${formatDay(o.startDate, today)} – ${formatDay(o.endDate, today)}`}
                      </Text>
                      <Text variant="caption" numberOfLines={2}>
                        {o.reason}
                      </Text>
                    </View>
                    <Badge label="Sample" tone="neutral" />
                    <Button title="Remove" variant="text-danger" size="sm" onPress={() => setRemovingOff(o)} />
                  </View>
                ))}
              </View>
            )}
            <View className="border-t border-border px-5 py-3">
              <Button title="Add day off" variant="outline" size="sm" className="self-start" onPress={() => setPickingDates(true)} />
            </View>
          </SectionCard>
        </View>

        <View className="min-w-0 flex-1 gap-6">
          <SectionCard title="Sample free times" subtitle="Updates as you edit hours and days off">
            <View className="gap-4 p-5">
              <MonthCalendar today={today} selected={date} onSelect={setDate} isOff={isOff} />
              <Text variant="label">{formatLongDate(date)}</Text>
              {slots.length === 0 ? (
                <Text variant="body-sm" tone="secondary">
                  {isOff(date) ? "Sample day off: no free times." : "No free sample times: outside the hours or fully booked."}
                </Text>
              ) : (
                <TimeChips slots={slots} label={`Sample free times on ${formatLongDate(date)}`} />
              )}
            </View>
          </SectionCard>

          {attention.length > 0 ? (
            <SectionCard title="Sample visits to review" subtitle="Scheduled, but now outside your hours or on a day off">
              <View accessibilityRole="list">
                {attention.map((v, i) => (
                  <Pressable
                    key={v.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${patientName(v.patientId)}, ${formatVisit(v.date, v.startTime, today)}. Open sample visit`}
                    onPress={() => router.push(doctorPaths.sampleVisit(v.id))}
                    className={cn(
                      "flex-row items-center gap-3 px-5 py-3 web:hover:bg-surface-secondary active:bg-surface-secondary",
                      i > 0 && "border-t border-border",
                    )}
                  >
                    <Icon name="alert" tone="warning" />
                    <View className="min-w-0 flex-1">
                      <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
                        {patientName(v.patientId)}
                      </Text>
                      <Text variant="caption">{formatVisit(v.date, v.startTime, today)}</Text>
                    </View>
                    <Icon name="chevron-right" size="sm" tone="tertiary" />
                  </Pressable>
                ))}
              </View>
            </SectionCard>
          ) : null}
        </View>
      </View>

      <HoursModal
        draft={hoursDraft}
        onClose={() => setHoursDraft(null)}
        onSave={(block) => {
          const store = doctorDemo();
          if (!store || !hoursDraft) return false;
          const r = hoursDraft.mode === "add" ? store.addHours(doctor.id, block) : store.updateHours(doctor.id, hoursDraft.from, block);
          return r.ok ? (done(r, hoursDraft.mode === "add" ? "Sample hours added" : "Sample hours updated"), true) : r.message;
        }}
      />

      <Modal
        visible={removingHours !== null}
        onClose={() => setRemovingHours(null)}
        title="Remove these sample hours?"
        description={removingHours ? `${WEEKDAY_OPTIONS.find((o) => o.value === String(removingHours.weekday))?.label} ${removingHours.start}–${removingHours.end}. Existing sample visits stay as they are.` : undefined}
        dismissible={false}
        actions={
          <>
            <Button title="Keep" variant="text" size="md" onPress={() => setRemovingHours(null)} />
            <Button
              title="Remove"
              variant="destructive"
              size="md"
              onPress={() => {
                const store = doctorDemo();
                const block = removingHours;
                setRemovingHours(null);
                if (store && block) done(store.removeHours(doctor.id, block), "Sample hours removed");
              }}
            />
          </>
        }
      />

      <DateRangeSheet
        visible={pickingDates}
        today={today}
        initial={{ from: null, to: null }}
        onClose={() => setPickingDates(false)}
        onApply={(r) => {
          setPickingDates(false);
          setRange(r);
        }}
      />
      <DayOffReasonModal
        range={range}
        today={today}
        onClose={() => setRange(null)}
        onSave={(reason) => {
          const store = doctorDemo();
          if (!store || !range) return false;
          const r = store.addDayOff(doctor.id, { startDate: range.from, endDate: range.to, reason });
          return r.ok ? (done(r, "Sample day off added"), true) : r.message;
        }}
      />

      <Modal
        visible={removingOff !== null}
        onClose={() => setRemovingOff(null)}
        title="Remove this sample day off?"
        description={removingOff ? `${removingOff.startDate} – ${removingOff.endDate}: ${removingOff.reason}` : undefined}
        dismissible={false}
        actions={
          <>
            <Button title="Keep" variant="text" size="md" onPress={() => setRemovingOff(null)} />
            <Button
              title="Remove"
              variant="destructive"
              size="md"
              onPress={() => {
                const store = doctorDemo();
                const off = removingOff;
                setRemovingOff(null);
                if (store && off) done(store.removeDayOff(doctor.id, off.id), "Sample day off removed");
              }}
            />
          </>
        }
      />
    </View>
  );
}

/** Add or edit one block of sample hours. `onSave` returns true, or the refusal message to show in the form. */
function HoursModal({ draft, onClose, onSave }: { draft: HoursDraft | null; onClose: () => void; onSave: (b: WeeklyBlock) => true | false | string }) {
  const initial = draft?.mode === "edit" ? draft.from : { weekday: 1, start: "09:00", end: "13:00" };
  const key = draft ? `${draft.mode}:${initial.weekday}:${initial.start}` : "closed";
  return draft ? <HoursForm key={key} initial={initial} title={draft.mode === "add" ? "Add sample hours" : "Edit sample hours"} onClose={onClose} onSave={onSave} /> : null;
}

function HoursForm({
  initial,
  title,
  onClose,
  onSave,
}: {
  initial: WeeklyBlock;
  title: string;
  onClose: () => void;
  onSave: (b: WeeklyBlock) => true | false | string;
}) {
  const [weekday, setWeekday] = useState(String(initial.weekday));
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    const result = onSave({ weekday: Number(weekday), start: start.trim(), end: end.trim() });
    if (result === true) onClose();
    else if (typeof result === "string") setError(result);
  };
  return (
    <Modal
      visible
      onClose={onClose}
      title={title}
      description="Times are in India time, 24-hour HH:MM."
      dismissible={false}
      actions={
        <>
          <Button title="Cancel" variant="text" size="md" onPress={onClose} />
          <Button title="Save" size="md" onPress={save} />
        </>
      }
    >
      <View className="gap-3">
        <Select label="Day" value={weekday} options={WEEKDAY_OPTIONS} onChange={setWeekday} />
        <Input label="Start" value={start} onChangeText={setStart} placeholder="09:00" autoCorrect={false} maxLength={5} />
        <Input label="End" value={end} onChangeText={setEnd} placeholder="13:00" autoCorrect={false} maxLength={5} error={error ?? undefined} />
      </View>
    </Modal>
  );
}

function DayOffReasonModal({
  range,
  today,
  onClose,
  onSave,
}: {
  range: { from: string; to: string } | null;
  today: string;
  onClose: () => void;
  onSave: (reason: string) => true | false | string;
}) {
  return range ? <DayOffForm key={`${range.from}:${range.to}`} range={range} today={today} onClose={onClose} onSave={onSave} /> : null;
}

function DayOffForm({
  range,
  today,
  onClose,
  onSave,
}: {
  range: { from: string; to: string };
  today: string;
  onClose: () => void;
  onSave: (reason: string) => true | false | string;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const label = range.from === range.to ? formatDay(range.from, today) : `${formatDay(range.from, today)} – ${formatDay(range.to, today)}`;
  return (
    <Modal
      visible
      onClose={onClose}
      title="Add a sample day off"
      description={`${label}. Existing sample visits on these days stay as they are and are listed for review.`}
      dismissible={false}
      actions={
        <>
          <Button title="Cancel" variant="text" size="md" onPress={onClose} />
          <Button
            title="Save"
            size="md"
            disabled={!reason.trim()}
            onPress={() => {
              const result = onSave(reason);
              if (result === true) onClose();
              else if (typeof result === "string") setError(result);
            }}
          />
        </>
      }
    >
      <Textarea
        label="Reason"
        value={reason}
        onChangeText={(t) => {
          setReason(t);
          setError(null);
        }}
        maxLength={REASON_MAX}
        showCount
        placeholder="For example: medical conference"
        error={error ?? undefined}
      />
    </Modal>
  );
}
