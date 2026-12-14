import type { Href } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Icon, Logo, Text } from "@/shared/components/ui";
import { guardedNavigate } from "@/shared/lib/leave-guard";
import { cn } from "@/shared/lib/cn";
import { openTab } from "@/shared/lib/navigate";

import { NavMoreMenu } from "./NavMoreMenu";
import { usePillTone } from "./pillTone";
import type { NavItemModel } from "./types";

export type PillNavbarProps = {
  items: readonly NavItemModel[];
  /** Listed under "More"; empty hides it. */
  overflow: readonly NavItemModel[];
  activeKey: string | undefined;
  /** Screen reader name, e.g. "Admin navigation". */
  label: string;
  /** Where the logo goes: the workspace home. */
  homeHref: string;
  /** Right-hand slot: the profile menu's pill trigger. */
  right: ReactNode;
};

/**
 * Plan 52: desktop navigation. A floating, rounded pill: light with black labels in the light
 * theme, dark brand ink with white labels in the dark theme (see pillTone). Logo left, links
 * centre, profile right. In the layout flow above the top bar.
 */
export function PillNavbar({ items, overflow, activeKey, label, homeHref, right }: PillNavbarProps) {
  const t = usePillTone();
  return (
    <View className="items-center px-6 pt-safe-offset-4 pb-1">
      <View
        accessibilityRole="navigation"
        aria-label={label}
        className={cn("h-16 w-full max-w-[1100px] flex-row items-center gap-4 rounded-full border py-2 pl-2 pr-2 shadow-raised", t.bar)}
      >
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="AgentDesk home"
          onPress={() => guardedNavigate(() => openTab(homeHref as Href))}
          className={cn("size-12 items-center justify-center rounded-md web:transition-opacity web:hover:opacity-90 active:opacity-80 web:focus-visible:outline-2 web:focus-visible:outline-offset-2", t.focus)}
        >
          {/* Plan 58: the 48 px tile on its own, no circle behind it; matches the 48 px profile pill. */}
          <Logo variant="mark" size="lg" />
        </Pressable>
        <View className="min-w-0 flex-1 flex-row items-center justify-center gap-1">
          {items.map((item) => (
            <PillLink key={item.key} item={item} selected={item.key === activeKey} />
          ))}
          <NavMoreMenu items={overflow} activeKey={activeKey} variant="pill" />
        </View>
        <View className="items-end">{right}</View>
      </View>
    </View>
  );
}

function PillLink({ item, selected }: { item: NavItemModel; selected: boolean }) {
  const count = item.badge && item.badge > 0 ? item.badge : 0;
  const t = usePillTone();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={count > 0 ? `${item.label}, ${count} waiting` : item.label}
      accessibilityState={{ selected }}
      aria-current={selected ? "page" : undefined}
      onPress={() => guardedNavigate(() => openTab(item.href as Href))}
      className={cn(
        "h-11 flex-row items-center gap-2 rounded-full px-4 web:transition-colors web:focus-visible:outline-2",
        t.focus,
        selected ? t.on : t.hover,
      )}
    >
      <Icon name={item.icon} size="sm" tone={selected ? t.text : t.muted} faded={!selected} />
      <Text variant="body-sm" tone={selected ? t.text : t.muted} numberOfLines={1} className={selected ? "font-inter-semibold" : "font-inter-medium"}>
        {item.label}
      </Text>
      {count > 0 ? (
        <View className="h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5">
          <Text variant="caption" tone="onAccent" className="font-inter-semibold">
            {count > 99 ? "99+" : String(count)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
