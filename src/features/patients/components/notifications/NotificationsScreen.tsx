import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { Button, EmptyState, Icon, Tabs, Text, useToast } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { NotificationListSkeleton } from "../skeletons/PatientSkeletons";

import { SectionError } from "../dashboard/SectionError";
import { markAllNotificationsRead, markNotificationRead, type AppNotification } from "../../api/notifications";
import { useNotifications } from "../../hooks/useNotifications";
import { formatNotificationTime, notificationIcon } from "../../lib/notifications";

/* The patient's notifications (plan 39b): real data from the server, own only, newest first.
Opening one marks it read and opens its visit. Nothing is stored on the device. */

type Filter = "all" | "unread";
const tabs: { label: string; value: Filter }[] = [
  { label: "All", value: "all" },
  { label: "Unread", value: "unread" },
];

export function NotificationsScreen() {
  const pull = usePullToRefresh();
  const [filter, setFilter] = useState<Filter>("all");
  const list = useNotifications(filter === "unread");
  const toast = useToast();
  const [marking, setMarking] = useState(false);
  const now = new Date();
  const unread = list.status === "ready" ? list.data.unreadCount : 0;

  const open = async (n: AppNotification) => {
    if (!n.isRead) {
      try {
        await markNotificationRead(n.id);
      } catch {
        // Opening still works; the dot stays until the next refresh.
      }
      list.refresh();
    }
    if (n.appointmentId) router.push({ pathname: "/patient/appointments/[id]", params: { id: n.appointmentId } });
  };

  const markAll = async () => {
    setMarking(true);
    try {
      await markAllNotificationsRead();
      list.refresh();
    } catch {
      toast({ message: "Couldn't mark them as read. Try again.", tone: "danger" });
    } finally {
      setMarking(false);
    }
  };

  return (
    <ScrollView className="flex-1" refreshControl={pull} contentContainerClassName="mx-auto w-full max-w-[760px] gap-6 px-5 py-8">
      <View className="flex-row items-center justify-between gap-4">
        <Text variant="h3" accessibilityRole="header">
          Notifications
        </Text>
        <Button title="Mark all as read" variant="secondary" size="sm" loading={marking} disabled={unread === 0} onPress={markAll} />
      </View>
      <Tabs accessibilityLabel="Notifications" value={filter} options={tabs} onChange={setFilter} />

      {list.status === "loading" ? (
        <NotificationListSkeleton />
      ) : list.status === "error" ? (
        <SectionError error={list.error} onRetry={list.reload} />
      ) : list.data.notifications.length === 0 ? (
        <View className="rounded-xl border border-border native:corner-squircle">
          <EmptyState
            icon="bell-empty"
            title={filter === "unread" ? "No unread notifications" : "No notifications yet"}
            description="Updates about your visits, like a completed appointment, appear here."
          />
        </View>
      ) : (
        <View className="gap-3">
          <View accessibilityRole="list" className="overflow-hidden rounded-xl border border-border bg-surface native:corner-squircle">
            {list.data.notifications.map((n, i) => (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                accessibilityLabel={`${n.isRead ? "" : "Unread. "}${n.title}. ${n.message}${n.appointmentId ? " Open visit" : ""}`}
                onPress={() => void open(n)}
                className={`flex-row items-start gap-3 p-4 web:transition-colors web:hover:bg-canvas-subtle active:bg-canvas-subtle ${i === 0 ? "" : "border-t border-border"}`}
              >
                <View className="size-10 items-center justify-center rounded-full bg-surface-secondary">
                  <Icon name={notificationIcon(n.type)} tone={n.isRead ? "secondary" : "accent"} />
                </View>
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text variant="label" className={n.isRead ? "" : "font-inter-semibold"} numberOfLines={1}>
                    {n.title}
                  </Text>
                  <Text variant="body-sm" tone="secondary">
                    {n.message}
                  </Text>
                  <Text variant="caption">{formatNotificationTime(n.createdAt, now)}</Text>
                </View>
                {n.isRead ? null : <View accessibilityElementsHidden className="mt-2 size-2.5 rounded-full bg-accent" />}
              </Pressable>
            ))}
          </View>
          {list.data.pagination.total > list.data.notifications.length ? (
            <Text variant="caption" className="text-center">
              Showing the latest {list.data.notifications.length} of {list.data.pagination.total}.
            </Text>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}
