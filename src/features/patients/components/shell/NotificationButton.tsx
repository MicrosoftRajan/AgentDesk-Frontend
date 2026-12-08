import { router } from "expo-router";
import { View } from "react-native";

import { Icon, IconButton, Text } from "@/shared/components/ui";

import { DEMO_MODE } from "../../fixtures";
import { useUnreadCount } from "../../hooks/useNotifications";
import { unreadLabel } from "../../lib/notifications";

/**
 * Opens Notifications, with the real unread count from the server (plan 39b). The count updates
 * live and shows nothing while unknown, so the bell never shows a number it can't know. In
 * development demo mode the screen shows samples and the bell shows no count.
 */
export function NotificationButton() {
  const count = useUnreadCount(!DEMO_MODE);
  const { badge, a11y } = unreadLabel(count ?? 0);
  return (
    <View>
      <IconButton
        accessibilityLabel={a11y}
        variant="ghost"
        icon={<Icon name="bell" tone="secondary" />}
        onPress={() => router.push("/patient/notifications")}
      />
      {badge ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5"
        >
          <Text variant="caption" tone="onAccent" className="font-inter-semibold">
            {badge}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
