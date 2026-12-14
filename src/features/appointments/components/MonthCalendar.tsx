import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { Button, Chip, Icon, IconButton, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { useMonthAvailability } from "../hooks/useAppointments";
import {
  bookableMonths,
  dayLabel,
  dayState,
  isSelectable,
  monthGrid,
  monthOf,
  monthTitle,
  WEEKDAY_INITIALS,
  type DayState,
} from "../lib/calendar";

export type MonthCalendarProps = {
  doctorId: string;
  today: string;
  selected: string;
  onSelect: (date: string) => void;
};

/**
 * The doctor's month (plan 54). Which dates have free times comes from the server's month view;
 * past dates and dates beyond the 90-day booking window can't be picked. While the month loads, or
 * if it can't be loaded, open dates stay pickable and the free times below still load per date.
 */
export function MonthCalendar({ doctorId, today, selected, onSelect }: MonthCalendarProps) {
  const months = useMemo(() => bookableMonths(today), [today]);
  const [month, setMonth] = useState(() => (months.includes(monthOf(selected)) ? monthOf(selected) : months[0]!));
  const [choosing, setChoosing] = useState(false);
  const availability = useMonthAvailability(doctorId, month);

  const counts = useMemo(
    () => (availability.status === "ready" ? new Map(availability.data.days.map((d) => [d.date, d.freeSlots])) : null),
    [availability.status, availability.data],
  );
  const index = months.indexOf(month);
  const go = (next: string) => {
    setMonth(next);
    setChoosing(false);
  };

  return (
    <View className="gap-4 rounded-2xl bg-accent-soft p-4 native:corner-squircle">
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="label" className="font-inter-semibold">
          Availability
        </Text>
        <View className="flex-row items-center gap-1">
          <IconButton
            variant="ghost"
            size="sm"
            accessibilityLabel="Previous month"
            disabled={index <= 0}
            onPress={() => go(months[index - 1]!)}
            icon={<Icon name="chevron-left" size="sm" />}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${monthTitle(month)}, choose a month`}
            accessibilityState={{ expanded: choosing }}
            onPress={() => setChoosing((v) => !v)}
            hitSlop={6}
            className="h-9 flex-row items-center gap-1 rounded-full px-2 web:focus-visible:outline-2 web:focus-visible:outline-accent"
          >
            <Text variant="label">{monthTitle(month)}</Text>
            <Icon name={choosing ? "chevron-up" : "chevron-down"} size="sm" tone="secondary" />
          </Pressable>
          <IconButton
            variant="ghost"
            size="sm"
            accessibilityLabel="Next month"
            disabled={index >= months.length - 1}
            onPress={() => go(months[index + 1]!)}
            icon={<Icon name="chevron-right" size="sm" />}
          />
        </View>
      </View>

      {choosing ? (
        <View className="flex-row flex-wrap gap-2">
          {months.map((m) => (
            <Chip key={m} label={monthTitle(m)} size="sm" selected={m === month} onPress={() => go(m)} />
          ))}
        </View>
      ) : null}

      <View className="gap-1">
        <View className="flex-row" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {WEEKDAY_INITIALS.map((d, i) => (
            <Text key={i} variant="caption" tone="secondary" className="flex-1 text-center">
              {d}
            </Text>
          ))}
        </View>
        {monthGrid(month).map((week, w) => (
          <View key={w} className="flex-row">
            {week.map((date, i) =>
              date ? (
                <DayCell
                  key={date}
                  date={date}
                  state={dayState(date, today, counts)}
                  free={counts?.get(date)}
                  selected={date === selected}
                  onPress={() => onSelect(date)}
                />
              ) : (
                <View key={`blank-${i}`} className="flex-1" />
              ),
            )}
          </View>
        ))}
      </View>

      {availability.status === "error" ? (
        <View className="flex-row items-center justify-between gap-2">
          <Text variant="caption" className="flex-1">
            Couldn&apos;t check which days are free. You can still pick a day.
          </Text>
          <Button title="Retry" variant="text" size="sm" onPress={availability.reload} />
        </View>
      ) : (
        <View className="flex-row items-center gap-4" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Legend swatch="bg-surface" label="Free times" />
          <Legend swatch="border border-text-tertiary" label="Full or closed" />
        </View>
      )}
    </View>
  );
}

function DayCell({ date, state, free, selected, onPress }: { date: string; state: DayState; free?: number; selected: boolean; onPress: () => void }) {
  const enabled = isSelectable(state);
  return (
    <View className="flex-1 items-center p-0.5">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dayLabel(date, state, free)}
        accessibilityState={{ selected, disabled: !enabled }}
        disabled={!enabled}
        onPress={onPress}
        className={cn(
          "aspect-square w-full max-w-11 items-center justify-center rounded-full web:transition-colors",
          "web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
          selected
            ? "bg-accent"
            : enabled
              ? "bg-surface web:hover:bg-surface-secondary active:bg-surface-secondary"
              : "bg-transparent",
        )}
      >
        <Text
          variant="label"
          tone={selected ? "onAccent" : enabled ? "default" : "tertiary"}
          className={cn(state === "past" && "line-through")}
        >
          {String(Number(date.slice(8)))}
        </Text>
      </Pressable>
    </View>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View className={cn("size-3 rounded-full", swatch)} />
      <Text variant="caption">{label}</Text>
    </View>
  );
}
