import { Pressable, View } from "react-native";

import { Badge, EmptyState, Icon, Text, type BadgeTone } from "@/shared/components/ui";
import { ActivityListSkeleton } from "../skeletons/PatientSkeletons";
import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import type { AppointmentStatus } from "../../api/types";
import type { Remote } from "@/shared/hooks/useRemoteData";
import type { ActivityItem, ActivityKind } from "../../lib/activity";
import { formatVisit } from "../../lib/clinic-time";
import { SectionError } from "./SectionError";
import { Section, SectionHeader } from "./SectionHeader";

const kindIcon: Record<ActivityKind, { icon: IconName; tone: "accent" | "info" | "danger" | "success" | "warning" }> = {
  booked: { icon: "calendar-check", tone: "accent" },
  rescheduled: { icon: "calendar-sync", tone: "info" },
  cancelled: { icon: "calendar-remove", tone: "danger" },
  completed: { icon: "check-circle", tone: "success" },
  missed: { icon: "alert", tone: "warning" },
};

const statusBadge: Record<AppointmentStatus, { label: string; tone: BadgeTone }> = {
  scheduled: { label: "Scheduled", tone: "accent" },
  in_consultation: { label: "With the doctor", tone: "info" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
  no_show: { label: "Missed", tone: "warning" },
  rescheduled: { label: "Moved", tone: "info" },
};

export type RecentActivityListProps = {
  activity: Remote<ActivityItem[]>;
  today: string;
  onOpen: (item: ActivityItem) => void;
};

export function RecentActivityList({ activity, today, onOpen }: RecentActivityListProps) {
  return (
    <Section>
      <SectionHeader title="Recent Activity" subtitle="From your appointments, by visit date" />
      {activity.status === "loading" ? (
        <ActivityListSkeleton />
      ) : activity.status === "error" ? (
        <SectionError error={activity.error} onRetry={activity.reload} />
      ) : activity.data.length === 0 ? (
        <View className="rounded-xl border border-border native:corner-squircle">
          <EmptyState
            icon="history"
            title="No recent activity"
            description="Bookings, changes, and cancellations will show up here."
          />
        </View>
      ) : (
        <View className="overflow-hidden rounded-xl border border-border bg-surface native:corner-squircle">
          {activity.data.map((item, i) => {
            const k = kindIcon[item.kind];
            const badge = statusBadge[item.status];
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}, ${item.doctorName}, ${formatVisit(item.date, item.startTime, today)}, ${badge.label}`}
                onPress={() => onOpen(item)}
                className={cn(
                  "flex-row items-center gap-3 p-4 web:transition-colors web:hover:bg-canvas-subtle active:bg-canvas-subtle",
                  i > 0 && "border-t border-border",
                )}
              >
                <View className="size-9 items-center justify-center rounded-full bg-surface-secondary">
                  <Icon name={k.icon} size="sm" tone={k.tone} />
                </View>
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text variant="label" numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text variant="caption" numberOfLines={1}>
                    {`${item.doctorName} · ${formatVisit(item.date, item.startTime, today)}`}
                  </Text>
                </View>
                <Badge label={badge.label} tone={badge.tone} />
              </Pressable>
            );
          })}
        </View>
      )}
    </Section>
  );
}
