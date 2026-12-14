import { useState } from "react";
import { Pressable, View } from "react-native";

import { BottomSheet, Button, IconButton, Icon, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatDay } from "../../patients/lib/clinic-time";
import { addMonths, MAX_RANGE_DAYS, monthGrid, monthLabel, monthOf, pickDay, type Month } from "../lib/calendar";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export type DateRangeSheetProps = {
  visible: boolean;
  /** Clinic date, YYYY-MM-DD. */
  today: string;
  initial: { from: string | null; to: string | null };
  onClose: () => void;
  onApply: (range: { from: string; to: string }) => void;
};

/** Month calendar for picking a from–to range (plan 35 D3). Built from existing components; no library. */
export function DateRangeSheet({ visible, today, initial, onClose, onApply }: DateRangeSheetProps) {
  const [range, setRange] = useState(initial);
  const [month, setMonth] = useState<Month>(monthOf(initial.from ?? today));

  // Reset only when the sheet opens. Plan 77: reset while rendering when the input changes (React’s documented pattern), not in an effect after paint.
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setRange(initial);
      setMonth(monthOf(initial.from ?? today));
    }
  }

  const { from, to } = range;
  const summary = from
    ? to
      ? `${formatDay(from, today)} – ${formatDay(to, today)}`
      : `From ${formatDay(from, today)} · now pick the last day`
    : "Pick the first day";

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Choose dates"
      footer={
        <Button
          title="Apply"
          disabled={!from || !to}
          onPress={() => {
            if (from && to) onApply({ from, to });
          }}
        />
      }
    >
      <Text variant="body-sm" tone="secondary" accessibilityLiveRegion="polite">
        {summary}
      </Text>
      <View className="flex-row items-center justify-between">
        <IconButton
          accessibilityLabel="Previous month"
          variant="ghost"
          icon={<Icon name="chevron-left" tone="secondary" />}
          onPress={() => setMonth((m) => addMonths(m, -1))}
        />
        <Text variant="label" accessibilityRole="header">
          {monthLabel(month)}
        </Text>
        <IconButton
          accessibilityLabel="Next month"
          variant="ghost"
          icon={<Icon name="chevron-right" tone="secondary" />}
          onPress={() => setMonth((m) => addMonths(m, 1))}
        />
      </View>
      <View className="gap-1">
        <View className="flex-row">
          {WEEKDAYS.map((d, i) => (
            <Text key={i} variant="caption" className="flex-1 text-center">
              {d}
            </Text>
          ))}
        </View>
        {monthGrid(month).map((week, w) => (
          <View key={w} className="flex-row">
            {week.map((day, i) => {
              if (!day) return <View key={i} className="h-10 flex-1" />;
              const isEnd = day === from || day === to;
              const inside = from && to && day > from && day < to;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatDay(day, today)}${day === today ? ", today" : ""}`}
                  accessibilityState={{ selected: Boolean(isEnd || inside) }}
                  onPress={() => setRange((r) => pickDay(r, day))}
                  className={cn(
                    "h-10 flex-1 items-center justify-center rounded-md web:transition-colors",
                    isEnd ? "bg-accent" : inside ? "bg-accent-soft" : "web:hover:bg-surface-secondary active:bg-surface-secondary",
                  )}
                >
                  <Text
                    variant="body-sm"
                    tone={isEnd ? "onAccent" : day === today ? "accent" : "default"}
                    className={day === today || isEnd ? "font-inter-semibold" : undefined}
                  >
                    {String(Number(day.slice(8)))}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <Text variant="caption">Up to {MAX_RANGE_DAYS} days. India time.</Text>
    </BottomSheet>
  );
}
