import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn } from "@/shared/lib/cn";

import { Icon } from "./Icon";
import { Text } from "./Text";
import type { FieldTone } from "./Input";

const tones = {
  glass: {
    off: "border-glass-muted bg-transparent",
    on: "border-brand-glow bg-brand-glow",
    check: "glass",
    label: "glassMuted",
  },
  light: {
    off: "border-onboard-light-tertiary bg-onboard-light-field",
    on: "border-onboard-light-accent bg-onboard-light-accent",
    check: "lightOnAccent",
    label: "lightMuted",
  },
  default: {
    off: "border-text-tertiary bg-surface",
    on: "border-accent bg-accent",
    check: "onAccent",
    label: "default",
  },
} as const;

export type CheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** A string, or text with an inline link (nest a `Text`). */
  label: ReactNode;
  /** Screen reader name when `label` is not plain text. */
  accessibilityLabel?: string;
  tone?: FieldTone;
  disabled?: boolean;
  className?: string;
};

export function Checkbox({
  checked,
  onChange,
  label,
  accessibilityLabel,
  tone = "default",
  disabled = false,
  className,
}: CheckboxProps) {
  const t = tones[tone];

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={accessibilityLabel ?? (typeof label === "string" ? label : undefined)}
      aria-checked={checked}
      disabled={disabled}
      hitSlop={8}
      onPress={() => onChange(!checked)}
      className={cn("flex-row items-center gap-3 self-start", disabled && "opacity-40", className)}
    >
      <View className={cn("size-6 items-center justify-center rounded-sm border-2 web:transition-colors", checked ? t.on : t.off)}>
        {checked ? <Icon name="check" size="sm" tone={t.check} /> : null}
      </View>
      <Text variant="body" tone={t.label}>
        {label}
      </Text>
    </Pressable>
  );
}
