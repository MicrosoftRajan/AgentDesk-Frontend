import { tokens } from "@agentdesk/design-tokens";
import type { ReactNode } from "react";
import { Pressable, View, type AccessibilityRole } from "react-native";

import { cn } from "@/shared/lib/cn";

export type PhoneCardProps = {
  children: ReactNode;
  /** raised: the stronger token shadow, for the one card that leads a screen. */
  raised?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  className?: string;
};

/**
 * Plan 69: the phone card. Surface, 2xl squircle corners, hairline border (shadows barely show in
 * dark mode, so the border keeps the edge) and a token shadow.
 */
export function PhoneCard({ children, raised, onPress, accessibilityLabel, accessibilityRole, className }: PhoneCardProps) {
  const box = cn("rounded-2xl border border-border bg-surface native:corner-squircle", className);
  const style = { boxShadow: raised ? tokens.shadow.raised : tokens.shadow.card };
  if (!onPress) {
    return (
      <View className={box} style={style}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole={accessibilityRole ?? "button"}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className={cn(box, "active:opacity-80")}
      style={style}
    >
      {children}
    </Pressable>
  );
}
