import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";

import { Button, Card, EmptyState, Icon, Tabs, Text } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import { clinicNow } from "../../../../patients/lib/clinic-time";
import { layoutFor } from "../../../../patients/lib/layout";
import { doctorDemo } from "../../../demo";
import { notificationsOf, unreadCount } from "../../../demo/notification-rules";
import type { SampleNotification, SampleNotificationType } from "../../../demo/types";
import { useDoctorDemoState } from "../../../hooks/useDoctorDemo";
import { useNow } from "../../../hooks/useNow";
import { formatInstant } from "../../../lib/approvals";
import { doctorPaths } from "../../../paths";
import { PageHeader } from "../../PageHeader";

/* The doctor's notifications (plan 38f). Development demo mode only: sample notifications in the
Doctor sample store. The backend has a notifications table but no API, so with demo mode off the
screen says so. Opening a notification marks it read and goes to its sample visit;
marking read changes only memory. No phone numbers or notes (decision 4). */

const ICONS: Record<SampleNotificationType, IconName> = {
  booked: "calendar-plus",
  rescheduled: "calendar-sync",
  cancelled: "calendar-remove",
  reminder: "bell",
};

export function DoctorNotificationsScreen() {
  const state = useDoctorDemoState();
  const now = useNow(30_000);
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const [filter, setFilter] = useState<"all" | "unread">("all");

  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") || !state) {
    return (
      <View className="flex-1 items-center justify-center p-8">
        <EmptyState icon="bell" title="Notifications aren't available yet" description="They need the notifications API, which isn't built yet." />
      </View>
    );
  }

  const today = clinicNow(now).date;
  const unread = unreadCount(state);
  const all = notificationsOf(state);
  const rows = filter === "unread" ? all.filter((n) => !n.read) : all;
  const open = (n: SampleNotification) => {
    doctorDemo()?.markNotificationRead(n.id);
    if (n.link) router.push(doctorPaths.sampleVisit(n.link.id));
  };

  return (
    <ScrollView className="flex-1" contentContainerClassName={cn("mx-auto w-full max-w-[880px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="Notifications"
        description={unread > 0 ? `${unread} unread` : "You're all caught up."}
        actions={
          <Button title="Mark all as read" variant="outline" size="md" disabled={unread === 0} onPress={() => doctorDemo()?.markAllNotificationsRead()} />
        }
      />
      <View
        accessible
        accessibilityRole="summary"
        testID="sample-notifications-banner"
        className="flex-row gap-3 rounded-lg border border-border bg-surface-secondary p-4 native:corner-squircle"
      >
        <Icon name="info" tone="info" />
        <View className="flex-1 gap-0.5">
          <Text variant="label">Sample notifications</Text>
          <Text variant="body-sm" tone="secondary">
            About your sample visits only. Nothing is sent to the server, and everything resets when the app reloads.
          </Text>
        </View>
      </View>

      <Tabs
        value={filter}
        onChange={setFilter}
        accessibilityLabel="Notification filter"
        fill={phone}
        options={[
          { label: "All", value: "all" },
          { label: unread > 0 ? `Unread (${unread})` : "Unread", value: "unread" },
        ]}
      />

      <Card tone="outline" padding="none">
        {rows.length === 0 ? (
          <EmptyState icon="bell-empty" title={filter === "unread" ? "No unread notifications" : "No notifications"} description="New ones appear here." />
        ) : (
          <View accessibilityRole="list">
            {rows.map((n, i) => (
              <NotificationRow key={n.id} n={n} today={today} first={i === 0} onOpen={() => open(n)} />
            ))}
          </View>
        )}
      </Card>
    </ScrollView>
  );
}

export function NotificationRow({ n, today, first, onOpen }: { n: SampleNotification; today: string; first: boolean; onOpen: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${n.read ? "" : "Unread. "}${n.title}. ${n.body}${n.link ? " Open" : ""}`}
      onPress={onOpen}
      className={cn(
        "flex-row items-start gap-3 px-5 py-3.5 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary web:focus-visible:outline-2 web:focus-visible:outline-accent",
        !first && "border-t border-border",
      )}
    >
      <View className="size-8 items-center justify-center rounded-full bg-surface-secondary">
        <Icon name={ICONS[n.type]} size="sm" tone={n.read ? "secondary" : "accent"} />
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="body-sm" numberOfLines={1} className={n.read ? "font-inter-medium" : "font-inter-semibold"}>
          {n.title}
        </Text>
        <Text variant="caption" tone="secondary" numberOfLines={2}>
          {n.body}
        </Text>
        <Text variant="caption" tone="tertiary">
          {formatInstant(n.at, today)}
        </Text>
      </View>
      {!n.read ? <View accessibilityElementsHidden className="mt-1.5 size-2 rounded-full bg-accent" /> : null}
    </Pressable>
  );
}
