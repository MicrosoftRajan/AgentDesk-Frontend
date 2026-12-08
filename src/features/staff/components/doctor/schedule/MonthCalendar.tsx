import { useState } from "react";
import { Pressable, View } from "react-native";

import { Icon, IconButton, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { addDays, formatDay } from "../../../../patients/lib/clinic-time";
import { addMonths, monthGrid, monthLabel, monthOf, type Month } from "../../../lib/calendar";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const monthKey = (m: Month) => m.year * 12 + m.month;

export type MonthCalendarProps = {
  /** Clinic date, YYYY-MM-DD. */
  today: string;
  selected: string;
  onSelect: (date: string) => void;
  /** Last pickable day, in days from today (the booking window is 90). */
  maxDays?: number;
  /** Marks a day as a day off (sample schedule only; the real API doesn't list days off). */
  isOff?: (date: string) => boolean;
};

/** A one-month calendar for picking a single day from today up to `maxDays` ahead (plan 38e). Built from existing components. */
export function MonthCalendar({ today, selected, onSelect, maxDays = 90, isOff }: MonthCalendarProps) {
  const last = addDays(today, maxDays);
  const [month, setMonth] = useState<Month>(monthOf(selected));
  const canBack = monthKey(month) > monthKey(monthOf(today));
  const canForward = monthKey(month) < monthKey(monthOf(last));

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <IconButton
          accessibilityLabel="Previous month"
          variant="ghost"
          disabled={!canBack}
          icon={<Icon name="chevron-left" tone={canBack ? "secondary" : "tertiary"} />}
          onPress={() => canBack && setMonth((m) => addMonths(m, -1))}
        />
        <Text variant="label" accessibilityRole="header">
          {monthLabel(month)}
        </Text>
        <IconButton
          accessibilityLabel="Next month"
          variant="ghost"
          disabled={!canForward}
          icon={<Icon name="chevron-right" tone={canForward ? "secondary" : "tertiary"} />}
          onPress={() => canForward && setMonth((m) => addMonths(m, 1))}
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
              const inWindow = day >= today && day <= last;
              const isSelected = day === selected;
              const off = isOff?.(day) ?? false;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatDay(day, today)}${day === today ? ", today" : ""}${off ? ", day off" : ""}`}
                  accessibilityState={{ selected: isSelected, disabled: !inWindow }}
                  disabled={!inWindow}
                  onPress={() => onSelect(day)}
                  className={cn(
                    "h-10 flex-1 items-center justify-center rounded-md web:transition-colors",
                    isSelected ? "bg-accent" : off ? "bg-surface-secondary" : inWindow ? "web:hover:bg-surface-secondary active:bg-surface-secondary" : "opacity-40",
                  )}
                >
                  <Text
                    variant="body-sm"
                    tone={isSelected ? "onAccent" : off ? "tertiary" : day === today ? "accent" : "default"}
                    className={cn((day === today || isSelected) && "font-inter-semibold", off && !isSelected && "line-through")}
                  >
                    {String(Number(day.slice(8)))}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
