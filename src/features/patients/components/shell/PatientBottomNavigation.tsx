import { usePathname } from "expo-router";
import { Pressable, View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";
import { openTab } from "@/shared/lib/navigate";

import { activeNavItem, patientTabs } from "../../nav";

/** Phone navigation: Home, Doctors, AI (prominent, centre), Visits, Profile. */
export function PatientBottomNavigation() {
  const active = activeNavItem(usePathname());

  return (
    <View
      accessibilityRole="tablist"
      aria-label="Patient navigation"
      className="flex-row border-t border-border bg-canvas pb-safe"
    >
      {patientTabs.map((item) => {
        const selected = active?.key === item.key;
        const isAI = item.key === "assistant";
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.tab}
            accessibilityState={{ selected }}
            onPress={() => openTab(item.href)}
            className="min-h-14 flex-1 items-center justify-center gap-0.5 pt-1.5 active:opacity-70"
          >
            {isAI ? (
              <View
                className={cn(
                  "size-9 items-center justify-center rounded-full",
                  selected ? "bg-accent-pressed" : "bg-accent",
                )}
              >
                <Icon name={item.icon} tone="onAccent" />
              </View>
            ) : (
              <View className="size-9 items-center justify-center">
                <Icon name={item.icon} size="lg" tone={selected ? "accent" : "secondary"} faded={!selected} />
              </View>
            )}
            <Text
              variant="caption"
              tone={selected ? "accent" : "secondary"}
              className={selected ? "font-inter-semibold" : "font-inter-medium"}
            >
              {item.tab}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
