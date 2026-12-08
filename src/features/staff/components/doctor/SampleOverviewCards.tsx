import { router } from "expo-router";
import { View } from "react-native";

import { Button, Text } from "@/shared/components/ui";

import { clinicNow } from "../../../patients/lib/clinic-time";
import { doctorDemo } from "../../demo";
import { notificationsOf, unreadCount } from "../../demo/notification-rules";
import { useDoctorDemoState } from "../../hooks/useDoctorDemo";
import { doctorPaths } from "../../paths";
import { SectionCard } from "../SectionCard";
import { NotificationRow } from "./notifications/DoctorNotificationsScreen";

/* Overview card for development demo mode only (plan 38f): recent sample notifications from the
Doctor sample store, labelled Sample. Plan 39-fix removed the AI request and activity cards: doctors
have no approval queue. Renders nothing when demo mode is off, so the real overview is unchanged. */
export function SampleOverviewCards({ now }: { now: Date }) {
  const state = useDoctorDemoState();
  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") || !state) return null;

  const today = clinicNow(now).date;
  const notes = notificationsOf(state).slice(0, 3);
  const unread = unreadCount(state);

  return (
    <SectionCard
      title="Notifications (Sample)"
      subtitle={unread > 0 ? `${unread} unread` : "All read"}
      action={<Button title="View all" variant="text" size="sm" onPress={() => router.push(doctorPaths.notifications)} />}
    >
      {notes.length === 0 ? (
        <Text variant="body-sm" tone="secondary" className="p-5">
          No notifications.
        </Text>
      ) : (
        <View accessibilityRole="list">
          {notes.map((n, i) => (
            <NotificationRow
              key={n.id}
              n={n}
              today={today}
              first={i === 0}
              onOpen={() => {
                doctorDemo()?.markNotificationRead(n.id);
                if (n.link) router.push(doctorPaths.sampleVisit(n.link.id));
              }}
            />
          ))}
        </View>
      )}
    </SectionCard>
  );
}
