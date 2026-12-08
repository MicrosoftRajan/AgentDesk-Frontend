import { useState } from "react";
import { View } from "react-native";

import { Text } from "@/shared/components/ui";

import { clinicNow } from "@/features/patients/lib/clinic-time";

import type { AppointmentView, Availability, DoctorView, Slot } from "../api/appointments";
import { useAvailability } from "../hooks/useAppointments";
import { bookingDates, MAX_DAYS_AHEAD } from "../lib/booking";
import { ConfirmSlotSheet } from "./ConfirmSlotSheet";
import { DateStrip } from "./DateStrip";
import { MonthCalendar } from "./MonthCalendar";
import { SlotPicker } from "./SlotPicker";

const PAGE = 14;

export type SlotBookingProps = {
  mode: "book" | "reschedule";
  doctor: Pick<DoctorView, "id" | "fullName" | "specialization">;
  /** Reschedule: the visit being moved (its slot is not offered as a choice by the server anyway). */
  from?: { date: string; startTime: string };
  initialDate?: string;
  submit: (input: { date: string; startTime: string; reason?: string }) => Promise<AppointmentView>;
  onDone: (appointment: AppointmentView) => void;
  /** Staff screens (plan 35b): the real availability fetcher (stable), staff wording, and the patient's name. */
  loadAvailability?: (doctorId: string, date: string) => Promise<Availability>;
  audience?: "patient" | "staff";
  patientName?: string;
  /** Plan 54: "calendar" shows the month view (patient doctor profile). The strip stays the default,
   * so rescheduling and the staff screens are unchanged. */
  datePicker?: "strip" | "calendar";
};

/** Date strip + live free times + confirm sheet. Shared by booking and rescheduling. */
export function SlotBooking({
  mode,
  doctor,
  from,
  initialDate,
  submit,
  onDone,
  loadAvailability,
  audience = "patient",
  patientName,
  datePicker = "strip",
}: SlotBookingProps) {
  const today = clinicNow(new Date()).date;
  const [count, setCount] = useState(PAGE);
  const [date, setDate] = useState(initialDate && initialDate >= today ? initialDate : today);
  const [picked, setPicked] = useState<Slot | null>(null);
  const availability = useAvailability(doctor.id, date, loadAvailability);
  const dates = bookingDates(today, count);
  const choose = (d: string) => {
    setDate(d);
    setPicked(null);
  };

  return (
    <View className="gap-6">
      <View className="gap-3">
        <Text variant="h4" accessibilityRole="header">
          {mode === "book" ? "Choose a day" : "Choose a new day"}
        </Text>
        {datePicker === "calendar" ? (
          <MonthCalendar doctorId={doctor.id} today={today} selected={date} onSelect={choose} />
        ) : (
          <DateStrip
            dates={dates}
            selected={date}
            today={today}
            onSelect={choose}
            onMore={count <= MAX_DAYS_AHEAD ? () => setCount((c) => c + PAGE) : undefined}
          />
        )}
      </View>
      <View className="gap-3">
        <View className="flex-row items-end justify-between">
          <Text variant="h4" accessibilityRole="header">
            Free times
          </Text>
          <Text variant="caption">India time · updates live</Text>
        </View>
        <SlotPicker availability={availability} selected={picked ? picked.startTime.slice(0, 5) : null} onPick={setPicked} />
      </View>

      <ConfirmSlotSheet
        mode={mode}
        audience={audience}
        patientName={patientName}
        doctor={doctor}
        date={date}
        today={today}
        slot={picked}
        from={from}
        onClose={() => setPicked(null)}
        submit={(input) => submit({ date, ...input })}
        onDone={(saved) => {
          setPicked(null);
          onDone(saved);
        }}
        onSlotTaken={availability.refresh}
      />
    </View>
  );
}
