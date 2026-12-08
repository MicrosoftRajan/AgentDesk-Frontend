import { Pressable, View } from "react-native";

import { cn } from "@/shared/lib/cn";

import { Text } from "./Text";

export type TabOption<T extends string> = { label: string; value: T };

export type TabsProps<T extends string> = {
  /** null: nothing selected yet (e.g. a required choice in a form). */
  value: T | null;
  options: ReadonlyArray<TabOption<T>>;
  onChange: (value: T) => void;
  /** Screen reader name for the group, e.g. "Appointment filter". */
  accessibilityLabel: string;
  /** Stretch segments to fill the row (default) or hug their labels. */
  fill?: boolean;
  /** `light`: fixed light palette for onboarding, sign-up and setup. */
  tone?: "default" | "light";
  className?: string;
};

const tabTones = {
  default: { bar: "bg-surface-secondary", on: "bg-surface shadow-card", text: "default", muted: "secondary" },
  light: { bar: "bg-onboard-light-chip", on: "bg-onboard-light-canvas shadow-card", text: "light", muted: "lightMuted" },
} as const;

/** Segmented control: 2–5 mutually exclusive views of the same content. Height 36. */
export function Tabs<T extends string>({
  value,
  options,
  onChange,
  accessibilityLabel,
  fill = true,
  tone = "default",
  className,
}: TabsProps<T>) {
  const t = tabTones[tone];
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      className={cn("h-9 flex-row rounded-full p-0.5", t.bar, !fill && "self-start", className)}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            aria-selected={selected}
            // The bar is 36; the slop keeps each tab's touch target at 44.
            hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => onChange(option.value)}
            className={cn(
              "items-center justify-center rounded-full px-4",
              "web:transition web:focus-visible:outline-2 web:focus-visible:outline-accent",
              fill && "flex-1",
              selected ? t.on : "web:hover:opacity-75 active:opacity-60",
            )}
          >
            <Text
              variant="label"
              tone={selected ? t.text : t.muted}
              className={selected ? "font-inter-semibold" : undefined}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
