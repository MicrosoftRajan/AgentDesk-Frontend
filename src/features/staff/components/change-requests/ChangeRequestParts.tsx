import { Pressable, View } from "react-native";

import { Badge, Icon, Text } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";

import type { ChangeRequestEvent, ChangeRequestSummary, ChangeRequestStatus } from "../../api/change-requests";
import { clinicNow, formatVisit } from "../../../patients/lib/clinic-time";
import { eventTitle, KIND_LABEL, STATUS_LABEL, STATUS_TONE } from "../../lib/change-requests";

/* Small shared pieces for the visit change request screens (plan 55c), used by the admin and the
doctor. Built only from the design-system components; the approval-center components stay demo-only. */

export function ChangeRequestStatusBadge({ status }: { status: ChangeRequestStatus }) {
  return <Badge label={STATUS_LABEL[status]} tone={STATUS_TONE[status]} />;
}

const EVENT_ICON: Record<string, IconName> = {
  pending: "send",
  under_review: "history",
  awaiting_patient_confirmation: "clock",
  approved: "check-circle",
  rejected: "close",
  withdrawn: "calendar-remove",
};

/** An ISO instant as clinic time, e.g. "Today, 4:10 PM". */
export function formatInstant(iso: string, today: string): string {
  const c = clinicNow(new Date(iso));
  return formatVisit(c.date, `${String(c.hour).padStart(2, "0")}:${String(c.minute).padStart(2, "0")}`, today);
}

/** The request's audit trail, oldest first. Notes appear only when the server sent them (admins). */
export function ChangeRequestTimeline({ events, today }: { events: ChangeRequestEvent[]; today: string }) {
  if (events.length === 0) {
    return (
      <Text variant="body-sm" tone="secondary">
        No history yet.
      </Text>
    );
  }
  return (
    <View className="gap-4">
      {events.map((e, i) => (
        <View key={`${e.createdAt}-${i}`} className="flex-row items-start gap-3">
          <View className="size-8 items-center justify-center rounded-full bg-surface-secondary">
            <Icon name={EVENT_ICON[e.toStatus] ?? "info"} tone="secondary" />
          </View>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="body-sm">{eventTitle(e)}</Text>
            <Text variant="caption">{formatInstant(e.createdAt, today)}</Text>
            {e.note ? (
              <Text variant="body-sm" tone="secondary">
                {`“${e.note}”`}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** A labelled row: icon, caption and value. */
export function InfoLine({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View className="flex-row items-start gap-3">
      <Icon name={icon} tone="secondary" />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="caption">{label}</Text>
        <Text variant="body-sm">{value}</Text>
      </View>
    </View>
  );
}

/** An inline error box (same look as the visit screens). */
export function InlineError({ message }: { message: string }) {
  return (
    <View accessibilityRole="alert" className="flex-row gap-3 rounded-lg border border-danger bg-danger-soft p-4 native:corner-squircle">
      <Icon name="alert" tone="danger" />
      <Text variant="body-sm" className="flex-1">
        {message}
      </Text>
    </View>
  );
}

/** One row of a request list. `showDoctor` adds the requesting doctor (admin list). */
export function ChangeRequestRow({
  row,
  today,
  onPress,
  showDoctor = false,
}: {
  row: ChangeRequestSummary;
  today: string;
  onPress: () => void;
  showDoctor?: boolean;
}) {
  const when = formatVisit(row.appointment.date, row.appointment.startTime, today);
  const detail = [when, showDoctor ? row.doctor.fullName : null, KIND_LABEL[row.kind]].filter(Boolean).join(" · ");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${row.patientName}, ${when}, ${STATUS_LABEL[row.status]}${row.isEmergency ? ", emergency" : ""}. Open request`}
      onPress={onPress}
      className="flex-row items-center gap-3 border-b border-border px-5 py-4 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary web:focus-visible:outline-2 web:focus-visible:outline-accent"
    >
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="label" numberOfLines={1}>
          {row.patientName}
        </Text>
        <Text variant="caption" numberOfLines={2}>
          {detail}
        </Text>
        {row.proposal ? <Text variant="caption">{`Proposal sent ${formatInstant(row.proposal.proposedAt, today)}`}</Text> : null}
      </View>
      {row.isEmergency ? <Badge label="Emergency" tone="danger" /> : null}
      <ChangeRequestStatusBadge status={row.status} />
    </Pressable>
  );
}
