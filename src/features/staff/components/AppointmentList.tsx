import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatTime, formatVisit } from "../../patients/lib/clinic-time";
import type { StaffAppointmentView } from "../api/types";
import { StatusBadge } from "./StatusBadge";

/* Appointment rows for staff screens. A table on wide screens, stacked cards on phones. Shows
patient name, doctor and time only: no reason, notes or phone numbers. Rows open the visit when
`onPress` is given. */

type Props = {
  rows: readonly StaffAppointmentView[];
  /** Table layout (wide) or cards (narrow). */
  wide: boolean;
  /** Clinic date; when given, rows show "Tomorrow · 10:30 AM" instead of the time alone. */
  today?: string;
  onPress?: (appointment: StaffAppointmentView) => void;
  /** Show the doctor column / line (default true). The Doctor workspace hides it: every row is theirs (plan 38b). */
  showDoctor?: boolean;
};

type When = (a: StaffAppointmentView) => string;

const patientName = (a: StaffAppointmentView) => a.patient?.fullName ?? "Patient";

export function AppointmentList({ rows, wide, today, onPress, showDoctor = true }: Props) {
  const when: When = (a) => (today ? formatVisit(a.date, a.startTime, today) : formatTime(a.startTime));
  return wide ? (
    <AppointmentTable rows={rows} when={when} onPress={onPress} showDoctor={showDoctor} />
  ) : (
    <AppointmentCards rows={rows} when={when} onPress={onPress} showDoctor={showDoctor} />
  );
}

/** A row: pressable (opens the visit) or plain. */
function Row({
  appointment,
  when,
  onPress,
  className,
  children,
}: {
  appointment: StaffAppointmentView;
  when: When;
  onPress?: (a: StaffAppointmentView) => void;
  className: string;
  children: ReactNode;
}) {
  if (!onPress) return <View className={className}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${patientName(appointment)}, ${appointment.doctor.fullName}, ${when(appointment)}. Open appointment`}
      onPress={() => onPress(appointment)}
      className={cn(
        className,
        "web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary web:focus-visible:outline-2 web:focus-visible:outline-accent",
      )}
    >
      {children}
    </Pressable>
  );
}

type ListProps = { rows: readonly StaffAppointmentView[]; when: When; onPress?: Props["onPress"]; showDoctor: boolean };

function AppointmentTable({ rows, when, onPress, showDoctor }: ListProps) {
  return (
    <View accessibilityRole="list">
      <View className="flex-row gap-4 border-b border-border bg-surface-secondary px-5 py-2">
        <Text variant="caption" className="w-44 uppercase">When</Text>
        <Text variant="caption" className="flex-1 uppercase">Patient</Text>
        {showDoctor ? <Text variant="caption" className="flex-1 uppercase">Doctor</Text> : null}
        <Text variant="caption" className="w-28 uppercase">Status</Text>
        {onPress ? <View className="w-5" /> : null}
      </View>
      {rows.map((a, i) => (
        <Row
          key={a.id}
          appointment={a}
          when={when}
          onPress={onPress}
          className={cn("flex-row items-center gap-4 px-5 py-3", i > 0 && "border-t border-border")}
        >
          <Text variant="body-sm" numberOfLines={1} className="w-44 font-inter-medium">
            {when(a)}
          </Text>
          <Text variant="body-sm" numberOfLines={1} className="min-w-0 flex-1">
            {patientName(a)}
          </Text>
          {showDoctor ? (
            <View className="min-w-0 flex-1">
              <Text variant="body-sm" numberOfLines={1}>
                {a.doctor.fullName}
              </Text>
              <Text variant="caption" numberOfLines={1}>
                {a.doctor.specialization}
              </Text>
            </View>
          ) : null}
          <View className="w-28">
            <StatusBadge status={a.status} />
          </View>
          {onPress ? <Icon name="chevron-right" size="sm" tone="tertiary" /> : null}
        </Row>
      ))}
    </View>
  );
}

function AppointmentCards({ rows, when, onPress, showDoctor }: ListProps) {
  return (
    <View accessibilityRole="list">
      {rows.map((a, i) => (
        <Row
          key={a.id}
          appointment={a}
          when={when}
          onPress={onPress}
          className={cn("gap-1.5 px-5 py-3.5", i > 0 && "border-t border-border")}
        >
          <View className="flex-row items-center gap-3">
            <Text variant="label" numberOfLines={1} className="min-w-0 flex-1">
              {patientName(a)}
            </Text>
            <StatusBadge status={a.status} />
          </View>
          <Text variant="body-sm" tone="secondary" numberOfLines={1}>
            {showDoctor ? `${when(a)} · ${a.doctor.fullName}` : when(a)}
          </Text>
        </Row>
      ))}
    </View>
  );
}
