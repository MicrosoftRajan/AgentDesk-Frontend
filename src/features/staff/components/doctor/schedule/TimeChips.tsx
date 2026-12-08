import { View } from "react-native";

import { Text } from "@/shared/components/ui";

import { formatTime } from "../../../../patients/lib/clinic-time";

/** Free times as read-only chips. Nothing is booked from here. */
export function TimeChips({ slots, label }: { slots: readonly { startTime: string }[]; label: string }) {
  return (
    <View accessibilityRole="list" accessibilityLabel={label} className="flex-row flex-wrap gap-2">
      {slots.map((s) => (
        <View key={s.startTime} className="rounded-full border border-border px-3 py-1.5">
          <Text variant="body-sm">{formatTime(s.startTime)}</Text>
        </View>
      ))}
    </View>
  );
}
