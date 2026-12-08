import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatTime } from "../../../../patients/lib/clinic-time";
import { weekRows } from "../../../lib/doctors";

export type HoursBlock = { startTime: string; endTime: string; slotDurationMinutes: number };

/** Seven rows, Monday first. A day with no hours reads "Not working". `actions` adds per-block controls (sample editor only). */
export function WeeklyHoursList({
  days,
  actions,
}: {
  days: readonly { dayOfWeek: number; blocks: readonly HoursBlock[] }[];
  actions?: (dayOfWeek: number, block: HoursBlock) => ReactNode;
}) {
  return (
    <View>
      {weekRows(days).map((row, i) => (
        <View key={row.dayOfWeek} className={cn("flex-row items-start gap-4 px-5 py-3", i > 0 && "border-t border-border")}>
          <Text variant="body-sm" className="w-24 font-inter-medium">
            {row.name}
          </Text>
          <View className="min-w-0 flex-1 gap-1.5">
            {row.blocks.length === 0 ? (
              <Text variant="body-sm" tone="tertiary">
                Not working
              </Text>
            ) : (
              row.blocks.map((b) => (
                <View key={b.startTime} className="flex-row flex-wrap items-center gap-x-2">
                  <Text variant="body-sm" className="flex-1">
                    {formatTime(b.startTime)} – {formatTime(b.endTime)}
                    <Text variant="caption"> · {b.slotDurationMinutes}-min slots</Text>
                  </Text>
                  {actions?.(row.dayOfWeek, b)}
                </View>
              ))
            )}
          </View>
        </View>
      ))}
    </View>
  );
}
