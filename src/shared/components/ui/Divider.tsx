import { View } from "react-native";

import { cn } from "@/shared/lib/cn";

import { Text } from "./Text";
import type { FieldTone } from "./Input";

const tones = {
  glass: { line: "bg-glass-border", text: "glassMuted" },
  default: { line: "bg-border", text: "secondary" },
  light: { line: "bg-onboard-light-line", text: "lightMuted" },
} as const;

/** Hairline rule, optionally split by a short word such as "Or". */
export function Divider({ label, tone = "default", className }: { label?: string; tone?: FieldTone; className?: string }) {
  const t = tones[tone];

  return (
    <View className={cn("flex-row items-center gap-4", className)}>
      <View className={cn("h-px flex-1", t.line)} />
      {label ? (
        <>
          <Text variant="body-sm" tone={t.text}>
            {label}
          </Text>
          <View className={cn("h-px flex-1", t.line)} />
        </>
      ) : null}
    </View>
  );
}
