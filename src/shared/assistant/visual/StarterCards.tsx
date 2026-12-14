import { Pressable, View } from "react-native";
import Animated, { Easing, FadeInDown, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { Icon, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";
import { curves, motion } from "@/shared/theme";

import type { Starter } from "../view-model";

/* Plan 71: "Try asking". One column on narrow columns, two from 560 px (the column's own width, so
the patient screen beside a sidebar lays out correctly). Each card sends its prompt, like a typed
message. Press scales it a touch; the web adds hover and a focus ring. Cards rise in, 40 ms apart.
Reduce Motion: no scale and no entrance. */

const TWO_COLUMNS_FROM = 560;
const GAP = 12;

function entrance(index: number) {
  return FadeInDown.duration(motion.normal)
    .easing(Easing.bezier(...curves.emphasized))
    .delay(index * 40)
    .reduceMotion(ReduceMotion.System);
}

function StarterCard({ starter, index, width, disabled, onPick }: { starter: Starter; index: number; width: number | `${number}%`; disabled: boolean; onPick: (prompt: string) => void }) {
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * 0.02 }] }));
  const press = (to: number) => {
    if (!reduceMotion) pressed.value = withTiming(to, { duration: motion.fast });
  };
  const subtitle = starter.prompt !== starter.title;

  return (
    <Animated.View entering={entrance(index)} style={[{ width }, pressStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={subtitle ? `${starter.title}. ${starter.prompt}` : starter.prompt}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => onPick(starter.prompt)}
        onPressIn={() => press(1)}
        onPressOut={() => press(0)}
        className={cn(
          "min-h-16 flex-row items-center gap-3 rounded-xl border border-border bg-surface/90 p-3 native:corner-squircle",
          "web:transition web:hover:border-accent web:hover:bg-surface-secondary active:bg-surface-secondary",
          "web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
          disabled && "opacity-60",
        )}
      >
        <View className="size-10 items-center justify-center rounded-full bg-accent-soft">
          <Icon name={starter.icon} size="md" tone="accent" />
        </View>
        <View className="flex-1 gap-0.5">
          <Text variant="label" className="font-inter-semibold" numberOfLines={2}>
            {starter.title}
          </Text>
          {subtitle ? (
            <Text variant="body-sm" tone="secondary" numberOfLines={2}>
              {starter.prompt}
            </Text>
          ) : null}
        </View>
        <Icon name="arrow-up-right" size="sm" tone="tertiary" />
      </Pressable>
    </Animated.View>
  );
}

export function StarterCards({
  starters,
  columnWidth,
  disabled,
  onPick,
}: {
  starters: readonly Starter[];
  /** The conversation column's width, from its onLayout (0 until measured). */
  columnWidth: number;
  disabled: boolean;
  onPick: (prompt: string) => void;
}) {
  if (starters.length === 0) return null;
  const two = columnWidth >= TWO_COLUMNS_FROM;
  const cardWidth = two ? (columnWidth - GAP) / 2 : "100%";
  return (
    <View className="w-full gap-2.5">
      <Text variant="caption" tone="tertiary" className="font-inter-medium uppercase tracking-wide">
        Try asking
      </Text>
      <View className="flex-row flex-wrap" style={{ gap: GAP }}>
        {starters.map((s, i) => (
          <StarterCard key={`${i}-${s.prompt}`} starter={s} index={i} width={cardWidth} disabled={disabled} onPick={onPick} />
        ))}
      </View>
    </View>
  );
}
