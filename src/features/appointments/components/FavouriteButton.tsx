import { useEffect, useRef } from "react";
import { Pressable } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import { Icon } from "@/shared/components/ui";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { cn } from "@/shared/lib/cn";
import { motion } from "@/shared/theme";

import { favouriteLabel } from "../lib/directory";

export type FavouriteButtonProps = {
  active: boolean;
  onToggle: () => void;
  disabled?: boolean;
  /** "onAccent" when it sits on the blue selected card or the profile hero. */
  tone?: "default" | "onAccent";
  className?: string;
};

/**
 * The heart (plan 54). 44pt circle. Red when saved: a semantic favourite colour (the danger token),
 * not a brand colour. One small pop when it turns on; none with Reduce Motion.
 */
export function FavouriteButton({ active, onToggle, disabled, tone = "default", className }: FavouriteButtonProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const was = useRef(active);

  useEffect(() => {
    if (active && !was.current && !reduced) {
      scale.value = withSequence(
        withTiming(1.2, { duration: motion.fast, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: motion.normal, easing: Easing.inOut(Easing.quad) }),
      );
    }
    was.current = active;
  }, [active, reduced, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const onAccent = tone === "onAccent";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={favouriteLabel(active)}
      accessibilityState={{ checked: active, disabled: !!disabled }}
      disabled={disabled}
      onPress={onToggle}
      className={cn(
        "size-11 items-center justify-center rounded-full border web:transition-colors",
        "web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
        onAccent
          ? "border-on-accent/40 bg-on-accent/10 active:bg-on-accent/20"
          : "border-border bg-surface web:hover:bg-surface-secondary active:bg-surface-secondary",
        disabled && "opacity-60",
        className,
      )}
    >
      <Animated.View style={style}>
        <Icon name={active ? "heart" : "heart-outline"} tone={active ? "danger" : onAccent ? "onAccent" : "secondary"} />
      </Animated.View>
    </Pressable>
  );
}
