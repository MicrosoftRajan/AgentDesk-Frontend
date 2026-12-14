import type { Href } from "expo-router";
import { Pressable, View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";
import { guardedNavigate } from "@/shared/lib/leave-guard";
import { cn } from "@/shared/lib/cn";
import { openTab } from "@/shared/lib/navigate";

import { NavMoreMenu } from "./NavMoreMenu";
import type { NavItemModel } from "./types";

export type FloatingTabBarProps = {
  items: readonly NavItemModel[];
  /** Listed under "More"; empty hides it. */
  overflow: readonly NavItemModel[];
  activeKey: string | undefined;
  /** Screen reader name, e.g. "Patient navigation". */
  label: string;
};

/**
 * Plan 52: tablet navigation. A centred, rounded, floating segmented bar: icon above label, the
 * active tab highlighted. It sits in the layout flow under the content (on the shell's canvas),
 * so it never covers a screen's last row and no screen needs extra bottom padding.
 */
export function FloatingTabBar({ items, overflow, activeKey, label }: FloatingTabBarProps) {
  return (
    <View className="items-center px-6 pb-safe-offset-4 pt-2">
      <View
        accessibilityRole="tablist"
        aria-label={label}
        className="flex-row gap-1 rounded-2xl border border-border bg-surface p-1.5 shadow-raised native:corner-squircle"
      >
        {items.map((item) => (
          <BarItem key={item.key} item={item} selected={item.key === activeKey} />
        ))}
        <NavMoreMenu items={overflow} activeKey={activeKey} variant="bar" />
      </View>
    </View>
  );
}

function BarItem({ item, selected }: { item: NavItemModel; selected: boolean }) {
  const count = item.badge && item.badge > 0 ? item.badge : 0;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={count > 0 ? `${item.label}, ${count} waiting` : item.label}
      accessibilityState={{ selected }}
      aria-current={selected ? "page" : undefined}
      onPress={() => guardedNavigate(() => openTab(item.href as Href))}
      className={cn(
        "h-16 min-w-22 items-center justify-center gap-1 rounded-xl px-4 web:transition-colors web:focus-visible:outline-2 web:focus-visible:outline-accent",
        selected ? "bg-accent-soft" : "web:hover:bg-surface-secondary active:bg-surface-secondary",
      )}
    >
      <Icon name={item.icon} size="lg" tone={selected ? "accent" : "secondary"} faded={!selected} />
      <Text variant="caption" tone={selected ? "accent" : "secondary"} numberOfLines={1} className={selected ? "font-inter-semibold" : "font-inter-medium"}>
        {item.label}
      </Text>
      {count > 0 ? <View className="absolute right-4 top-2.5 size-2 rounded-full bg-accent" /> : null}
    </Pressable>
  );
}
