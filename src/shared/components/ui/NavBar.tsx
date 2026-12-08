import type { ReactNode } from "react";
import { View } from "react-native";

import { cn } from "@/shared/lib/cn";

import { Icon } from "./Icon";
import { IconButton } from "./IconButton";
import { Text } from "./Text";

export type NavBarProps = {
  title: string;
  /** Shows a back button when set. */
  onBack?: () => void;
  backLabel?: string;
  /** Trailing actions, usually one or two ghost IconButtons. */
  actions?: ReactNode;
  /** Pad for the status bar (on by default). */
  safeTop?: boolean;
  className?: string;
};

/**
 * Top bar for screens that do not use a native stack header (custom web layouts, sheets).
 * Prefer Stack screen options for titles inside a navigator. Height 52, hairline below.
 */
export function NavBar({ title, onBack, backLabel = "Go back", actions, safeTop = true, className }: NavBarProps) {
  return (
    <View className={cn("border-b border-border bg-canvas", safeTop && "pt-safe", className)}>
      <View className="h-13 flex-row items-center px-2">
        <View className="min-w-11 flex-1 flex-row items-center">
          {onBack ? (
            <IconButton
              accessibilityLabel={backLabel}
              variant="ghost"
              icon={<Icon name="chevron-left" size="lg" tone="accent" />}
              onPress={onBack}
            />
          ) : null}
        </View>
        <Text variant="body" accessibilityRole="header" numberOfLines={1} className="shrink font-inter-semibold">
          {title}
        </Text>
        <View className="min-w-11 flex-1 flex-row items-center justify-end gap-1">{actions}</View>
      </View>
    </View>
  );
}
