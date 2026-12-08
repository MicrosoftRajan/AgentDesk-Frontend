import type { ReactNode } from "react";
import { Pressable, type PressableProps } from "react-native";

import { cn } from "@/shared/lib/cn";

import { Text } from "./Text";

const sizes = {
  sm: "h-8 px-3 gap-1.5",
  md: "h-9 px-4 gap-2",
} as const;

export type ChipProps = Omit<PressableProps, "children" | "style"> & {
  label: string;
  selected?: boolean;
  size?: keyof typeof sizes;
  icon?: ReactNode;
  className?: string;
};

/** Selectable pill: time slots, date picks, filter tabs. */
export function Chip({
  label,
  selected = false,
  size = "md",
  disabled,
  icon,
  className,
  ...props
}: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !!disabled }}
      aria-selected={selected}
      disabled={disabled}
      hitSlop={size === "sm" ? 6 : 4}
      className={cn(
        "flex-row items-center justify-center rounded-full border",
        sizes[size],
        "web:transition web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
        selected
          ? "border-accent bg-accent web:hover:bg-accent-hover active:bg-accent-pressed"
          : "border-border bg-surface web:hover:bg-surface-secondary active:bg-surface-secondary",
        disabled && "opacity-40",
        className,
      )}
      {...props}
    >
      {icon}
      <Text variant="label" tone={selected ? "onAccent" : "default"}>
        {label}
      </Text>
    </Pressable>
  );
}
