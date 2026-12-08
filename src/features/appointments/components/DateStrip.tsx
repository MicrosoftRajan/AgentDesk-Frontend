import { Pressable, ScrollView, View } from "react-native";

import { Button, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  return { weekday: WEEKDAYS[d.getUTCDay()]!, day: d.getUTCDate(), month: MONTHS[d.getUTCMonth()]! };
}

export type DateStripProps = {
  dates: string[];
  selected: string;
  today: string;
  onSelect: (date: string) => void;
  /** Shown when more dates are available inside the booking window. */
  onMore?: () => void;
};

/** Horizontal clinic-date picker. Dates come from the booking window; nothing here decides availability. */
export function DateStrip({ dates, selected, today, onSelect, onMore }: DateStripProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pr-2">
      {dates.map((date) => {
        const p = parts(date);
        const active = date === selected;
        return (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityLabel={`${date === today ? "Today, " : ""}${p.weekday} ${p.day} ${p.month}`}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(date)}
            className={cn(
              "h-18 w-14 items-center justify-center gap-0.5 rounded-lg border native:corner-squircle web:transition-colors",
              active
                ? "border-accent bg-accent"
                : "border-border bg-surface web:hover:bg-surface-secondary active:bg-surface-secondary",
            )}
          >
            <Text variant="caption" tone={active ? "onAccent" : "secondary"}>
              {date === today ? "Today" : p.weekday}
            </Text>
            <Text variant="h4" tone={active ? "onAccent" : "default"}>
              {String(p.day)}
            </Text>
            <Text variant="caption" tone={active ? "onAccent" : "secondary"}>
              {p.month}
            </Text>
          </Pressable>
        );
      })}
      {onMore ? (
        <View className="justify-center">
          <Button title="More dates" variant="text" size="sm" onPress={onMore} />
        </View>
      ) : null}
    </ScrollView>
  );
}
