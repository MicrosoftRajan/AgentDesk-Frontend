import type { Href } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { MenuItem, Popover, useAnchor } from "@/shared/components/shell/Popover";
import { SoonBadge } from "@/shared/components/shell/SoonBadge";
import { Icon, Text } from "@/shared/components/ui";
import { guardedNavigate } from "@/shared/lib/leave-guard";
import { cn } from "@/shared/lib/cn";
import { openTab } from "@/shared/lib/navigate";

import { usePillTone } from "./pillTone";
import type { NavItemModel } from "./types";

export type NavMoreMenuProps = {
  items: readonly NavItemModel[];
  activeKey: string | undefined;
  /** `bar`: a segment of the light tablet bar (menu opens upwards). `pill`: a link in the dark desktop navbar. */
  variant: "bar" | "pill";
};

/** Plan 52: the destinations that don't fit the bar or navbar. Hidden when there are none. */
export function NavMoreMenu({ items, activeKey, variant }: NavMoreMenuProps) {
  const { ref: anchorRef, rect: anchorRect, measure: measureAnchor } = useAnchor();
  const [open, setOpen] = useState(false);
  const pill = usePillTone();
  if (items.length === 0) return null;

  const current = items.some((item) => item.key === activeKey);
  const waiting = items.some((item) => (item.badge ?? 0) > 0);
  const close = () => setOpen(false);
  const go = (href: string) => {
    close();
    guardedNavigate(() => openTab(href as Href));
  };
  const a11yLabel = waiting ? "More, items waiting" : "More";

  return (
    <>
      <Pressable
        ref={anchorRef}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        accessibilityState={{ expanded: open, selected: current }}
        onPress={() => measureAnchor(() => setOpen(true))}
        className={
          variant === "bar"
            ? cn(
                "h-16 min-w-22 items-center justify-center gap-1 rounded-xl px-4 web:transition-colors web:focus-visible:outline-2 web:focus-visible:outline-accent",
                current ? "bg-accent-soft" : "web:hover:bg-surface-secondary active:bg-surface-secondary",
              )
            : cn(
                "h-11 flex-row items-center gap-2 rounded-full px-4 web:transition-colors web:focus-visible:outline-2",
                pill.focus,
                current ? pill.on : pill.hover,
              )
        }
      >
        {variant === "bar" ? (
          <>
            <Icon name="more" size="lg" tone={current ? "accent" : "secondary"} />
            <Text variant="caption" tone={current ? "accent" : "secondary"} className={current ? "font-inter-semibold" : "font-inter-medium"}>
              More
            </Text>
          </>
        ) : (
          <>
            <Text variant="body-sm" tone={current ? pill.text : pill.muted} className={current ? "font-inter-semibold" : "font-inter-medium"}>
              More
            </Text>
            <Icon name="chevron-down" size="sm" tone={current ? pill.text : pill.muted} />
          </>
        )}
        {waiting ? (
          <View className={cn("absolute size-2 rounded-full bg-accent", variant === "bar" ? "right-4 top-2.5" : "right-2 top-2")} />
        ) : null}
      </Pressable>
      <Popover
        visible={open}
        onClose={close}
        anchor={anchorRect}
        label="More navigation"
        width={248}
        placement={variant === "bar" ? "above" : "below"}
      >
        {items.map((item) => (
          <MoreRow key={item.key} item={item} selected={item.key === activeKey} onPress={() => go(item.href)} />
        ))}
      </Popover>
    </>
  );
}

function MoreRow({ item, selected, onPress }: { item: NavItemModel; selected: boolean; onPress: () => void }) {
  const count = item.badge && item.badge > 0 ? item.badge : 0;
  if (!item.soon && count === 0) {
    return <MenuItem label={item.label} icon={item.icon} selected={selected} onPress={onPress} />;
  }
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={item.soon ? `${item.label} (coming soon)` : `${item.label}, ${count} waiting`}
      accessibilityState={{ selected }}
      onPress={onPress}
      className="min-h-11 flex-row items-center gap-3 px-4 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary"
    >
      <Icon name={item.icon} tone="secondary" />
      <Text variant="body" className="flex-1">
        {item.label}
      </Text>
      {item.soon ? <SoonBadge /> : null}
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
