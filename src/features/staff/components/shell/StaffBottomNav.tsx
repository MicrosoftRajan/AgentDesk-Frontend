import { usePathname } from "expo-router";
import { Pressable, View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";
import { guardedNavigate } from "@/shared/lib/leave-guard";
import { openTab } from "@/shared/lib/navigate";

import { STAFF_DEMO_MODE } from "../../demo";
import { activeStaffItem, phoneTabsFor, type StaffWorkspaceRole } from "../../nav";

/** Phone navigation. Drawn only when the role has more than one destination. Items marked `phoneTab: false` are left out (plan 38f). */
export function StaffBottomNav({ role, withCards = false }: { role: StaffWorkspaceRole; withCards?: boolean }) {
  const items = phoneTabsFor(role, STAFF_DEMO_MODE, withCards);
  const active = activeStaffItem(role, usePathname(), STAFF_DEMO_MODE, withCards);
  if (items.length < 2) return null;

  return (
    <View accessibilityRole="tablist" className="flex-row border-t border-border bg-canvas pb-safe">
      {items.map((item) => {
        const selected = active?.key === item.key;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected }}
            onPress={() => guardedNavigate(() => openTab(item.href))}
            className="min-h-14 flex-1 items-center justify-center gap-0.5 pt-1.5 active:opacity-70"
          >
            <Icon name={item.icon} size="lg" tone={selected ? "accent" : "secondary"} faded={!selected} />
            <Text variant="caption" tone={selected ? "accent" : "secondary"} className="font-inter-medium">
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
