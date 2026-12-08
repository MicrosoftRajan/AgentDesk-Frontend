import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { colorValue } from "@agentdesk/design-tokens";

import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { curves, motion } from "@/shared/theme";

/** Pill dots: the current page is a wider white pill. Each dot is a 44 pt touch target. */
export function OnboardingPagination({
  count,
  page,
  onSelect,
  disabled,
}: {
  count: number;
  page: number;
  onSelect: (page: number) => void;
  disabled?: boolean;
}) {
  return (
    <View className="flex-row items-center" accessibilityRole="tablist">
      {Array.from({ length: count }, (_, i) => (
        <Pressable
          key={i}
          accessibilityRole="tab"
          accessibilityLabel={`Page ${i + 1} of ${count}`}
          accessibilityState={{ selected: i === page, disabled }}
          disabled={disabled}
          onPress={() => onSelect(i)}
          className="h-11 min-w-6 items-center justify-center px-1"
        >
          <Dot active={i === page} />
        </Pressable>
      ))}
    </View>
  );
}

/* White on the fixed onboarding blue. */
const ACTIVE = colorValue("brand-on-ink", "light");
const IDLE = colorValue("onboard-line", "light");

function Dot({ active }: { active: boolean }) {
  const reduceMotion = useReducedMotion();
  const on = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    on.set(
      withTiming(active ? 1 : 0, {
        duration: reduceMotion ? 0 : motion.slow,
        easing: Easing.bezier(...curves.emphasized),
      }),
    );
  }, [active, reduceMotion, on]);

  const style = useAnimatedStyle(() => ({
    width: 8 + 18 * on.get(),
    backgroundColor: on.get() > 0.5 ? ACTIVE : IDLE,
  }));

  return <Animated.View style={[{ height: 8, borderRadius: 4 }, style]} />;
}
