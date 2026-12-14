import { View } from "react-native";

import { Avatar, Badge, Button, EmptyState, Icon, Text } from "@/shared/components/ui";
import { UpcomingCardSkeleton } from "../skeletons/PatientSkeletons";

import type { AppointmentView } from "../../api/types";
import type { Remote } from "@/shared/hooks/useRemoteData";
import { formatTime, formatVisit } from "../../lib/clinic-time";
import { SectionError } from "./SectionError";
import { Section, SectionHeader } from "./SectionHeader";

export type UpcomingAppointmentCardProps = {
  upcoming: Remote<AppointmentView | null>;
  today: string;
  compact: boolean;
  onBook: () => void;
  onViewDetails: (appointment: AppointmentView) => void;
  onReschedule: (appointment: AppointmentView) => void;
  onCancel: (appointment: AppointmentView) => void;
};

export function UpcomingAppointmentCard({ upcoming, today, compact, ...actions }: UpcomingAppointmentCardProps) {
  return (
    <Section>
      <SectionHeader title="Upcoming Appointment" />
      {upcoming.status === "loading" ? (
        <UpcomingCardSkeleton compact={compact} />
      ) : upcoming.status === "error" ? (
        <SectionError error={upcoming.error} onRetry={upcoming.reload} />
      ) : upcoming.data === null ? (
        <View className="rounded-xl border border-border native:corner-squircle">
          <EmptyState
            icon="appointment"
            title="No upcoming appointments"
            description="Book your next visit whenever you're ready."
            action={<Button title="Book Appointment" size="md" onPress={actions.onBook} />}
          />
        </View>
      ) : (
        <AppointmentDetails appointment={upcoming.data} today={today} compact={compact} {...actions} />
      )}
    </Section>
  );
}

function AppointmentDetails({
  appointment,
  today,
  compact,
  onViewDetails,
  onReschedule,
  onCancel,
}: { appointment: AppointmentView; today: string; compact: boolean } & Pick<
  UpcomingAppointmentCardProps,
  "onViewDetails" | "onReschedule" | "onCancel"
>) {
  return (
    <View className="gap-5 rounded-xl border border-border bg-surface p-5 native:corner-squircle">
      <View className="flex-row items-start gap-4">
        <Avatar name={appointment.doctor.fullName} size="md" />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="h4" numberOfLines={2 /* plan 72 F1: phones only; the website keeps 1 */}>
            {appointment.doctor.fullName}
          </Text>
          <Text variant="body-sm" tone="secondary" numberOfLines={1}>
            {appointment.doctor.specialization}
          </Text>
        </View>
        <Badge label="Scheduled" tone="accent" />
      </View>

      <View className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
        <View className="flex-row items-center gap-3">
          <Icon name="calendar" tone="accent" />
          <Text variant="label">{formatVisit(appointment.date, appointment.startTime, today)}</Text>
        </View>
        <View className="flex-row items-center gap-3">
          <Icon name="clock" tone="secondary" />
          <Text variant="body-sm" tone="secondary">
            {`${formatTime(appointment.startTime)} – ${formatTime(appointment.endTime)} · India time`}
          </Text>
        </View>
        {appointment.reason ? (
          <View className="flex-row items-start gap-3">
            <Icon name="chat" tone="secondary" />
            <Text variant="body-sm" tone="secondary" className="flex-1" numberOfLines={2}>
              {appointment.reason}
            </Text>
          </View>
        ) : null}
      </View>

      <View className={compact ? "gap-2" : "flex-row flex-wrap items-center gap-3"}>
        <Button title="View Details" variant="secondary" size="md" onPress={() => onViewDetails(appointment)} />
        <Button title="Reschedule" variant="outline" size="md" onPress={() => onReschedule(appointment)} />
        <Button title="Cancel" variant="text-danger" size="md" onPress={() => onCancel(appointment)} />
      </View>
    </View>
  );
}

