import { useEffect } from "react";
import { Pressable } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { Icon, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";
import { curves, motion } from "@/shared/theme";

import { GradientFill, GradientGlow } from "./AssistantGradient";

/* The top-bar Ask AI button (plan 37). At rest it is the usual outline pill. While AgentDesk AI is
open (`open`, the shell's state, is the only source of truth) a blue-to-indigo gradient with a soft
glow and white text cross-fades in, and fades back out on close. The size never changes: the
gradient and the white content are overlays. Hover lifts it slightly on the web; pressing scales
it a touch. Reduce Motion makes the change instant and drops the scale. */

export function LauncherPill({
  open,
  compact,
  onPress,
  accessibilityLabel,
}: {
  open: boolean;
  compact: boolean;
  onPress: () => void;
  /* Plan 39e: optional, e.g. "Ask AI about <patient>" on the doctor's Patients list. */
  accessibilityLabel?: string;
}) {
  const reduceMotion = useReducedMotion();
  const active = useSharedValue(open ? 1 : 0);
  const pressed = useSharedValue(0);

  useEffect(() => {
    active.value = withTiming(open ? 1 : 0, { duration: reduceMotion ? 0 : motion.normal, easing: Easing.bezier(...curves.standard) });
  }, [open, reduceMotion, active]);

  const activeStyle = useAnimatedStyle(() => ({ opacity: active.value }));
  const restStyle = useAnimatedStyle(() => ({ opacity: 1 - active.value }));
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * 0.03 }] }));

  const press = (to: number) => {
    if (!reduceMotion) pressed.value = withTiming(to, { duration: motion.fast });
  };

  const content = (white: boolean) =>
    compact ? (
      <Icon name="ai" tone={white ? "onAccent" : "accent"} />
    ) : (
      <>
        <Icon name="ai" size="sm" tone={white ? "onAccent" : "accent"} />
        <Text variant="label" tone={white ? "onAccent" : "default"} className="font-inter-semibold">
          Ask AI
        </Text>
      </>
    );

  return (
    <Animated.View style={pressStyle}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? (open ? "Close AgentDesk AI" : "Ask AgentDesk AI")}
        accessibilityState={{ expanded: open }}
        hitSlop={4}
        onPress={onPress}
        onPressIn={() => press(1)}
        onPressOut={() => press(0)}
        className={cn(
          "flex-row items-center justify-center rounded-full",
          // At rest: phones keep the borderless ghost icon button, wider screens the outline pill.
          compact ? "size-9 web:hover:bg-surface-secondary" : "h-9 gap-1.5 border border-border px-4",
          "web:transition web:hover:opacity-90 active:opacity-85",
          "web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
        )}
      >
        {/* Glow and gradient sit on the border box (-inset-px), so the outline border disappears under them. */}
        <Animated.View pointerEvents="none" style={activeStyle} className="absolute -inset-x-3 -inset-y-2.5">
          <GradientGlow />
        </Animated.View>
        <Animated.View pointerEvents="none" style={activeStyle} className="absolute -inset-px overflow-hidden rounded-full">
          <GradientFill />
        </Animated.View>
        <Animated.View style={restStyle} className={cn("flex-row items-center", !compact && "gap-1.5")}>
          {content(false)}
        </Animated.View>
        <Animated.View pointerEvents="none" style={activeStyle} className="absolute inset-0 flex-row items-center justify-center gap-1.5">
          {content(true)}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
