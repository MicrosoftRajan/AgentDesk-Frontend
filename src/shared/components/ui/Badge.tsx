import { View } from "react-native";

import { cn } from "@/shared/lib/cn";

import { Text } from "./Text";

/* Status hues are for graphics (3:1), so the tone shows as a dot; the label stays in the
   text color, which reads at 14:1+ on every soft background. */
const tones = {
  neutral: { box: "bg-surface-secondary", dot: "bg-text-secondary" },
  accent: { box: "bg-accent-soft", dot: "bg-accent" },
  success: { box: "bg-success-soft", dot: "bg-success" },
  warning: { box: "bg-warning-soft", dot: "bg-warning" },
  danger: { box: "bg-danger-soft", dot: "bg-danger" },
  info: { box: "bg-info-soft", dot: "bg-info" },
} as const;

export type BadgeTone = keyof typeof tones;

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  className?: string;
};

/** Status pill, e.g. an appointment's state. */
export function Badge({ label, tone = "neutral", className }: BadgeProps) {
  return (
    <View className={cn("h-6 flex-row items-center gap-1.5 self-start rounded-full px-2.5", tones[tone].box, className)}>
      <View className={cn("size-1.5 rounded-full", tones[tone].dot)} />
      <Text variant="caption" tone="default" className="font-inter-medium">
        {label}
      </Text>
    </View>
  );
}

export type CountBadgeProps = {
  count: number;
  /** Describes what is being counted, e.g. "unread notifications". */
  accessibilityLabel: string;
  className?: string;
};

/** Small red dot with a number, pinned to an icon or tile corner. */
export function CountBadge({ count, accessibilityLabel, className }: CountBadgeProps) {
  if (count <= 0) return null;
  return (
    <View
      accessible
      accessibilityLabel={`${count} ${accessibilityLabel}`}
      className={cn("h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1.5", className)}
    >
      <Text variant="caption" tone="onAccent" className="font-inter-semibold">
        {count > 99 ? "99+" : String(count)}
      </Text>
    </View>
  );
}
