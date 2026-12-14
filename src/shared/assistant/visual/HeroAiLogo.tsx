import { useEffect, useRef } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { TILE, TILE_RADIUS } from "@/shared/brand/mark";
import { BrandMark } from "@/shared/components/ui";
import { motion, spring } from "@/shared/theme";

import { AiMark } from "./AiMark";
import { GradientFill, GradientGlow } from "./AssistantGradient";

/* Plan 71: the assistant's animated logo.
- hero / compact (the centre of an empty conversation): the main AgentDesk logo, BrandMark (plan 57,
  artwork unchanged), at the user's request (2026-12-14). The rings follow its rounded tile.
- avatar (the typing indicator): the gradient disc with the white AI mark (plan 37 look). Colours are existing tokens only (via GradientFill, GradientGlow, border-accent).
Motion, transform and opacity only, on the UI thread:
- idle: the disc breathes (1 → 1.04) and the halo brightens and dims; two rings ripple out, staggered.
- thinking: the rings ripple twice as often and the halo stays bright.
- pulseKey changes (a reply arrived): one small spring pulse.
Every loop is cancelled on unmount and when the state changes. Reduce Motion: all still. */

const SIZES = {
  hero: { disc: 112, mark: 60 },
  compact: { disc: 88, mark: 48 },
  avatar: { disc: 28, mark: 16 },
} as const;

export type HeroAiLogoSize = keyof typeof SIZES;

const BREATHE_HALF_MS = 2_000;
const RIPPLE_IDLE_MS = 3_200;
const RIPPLE_THINKING_MS = 1_600;

function Ring({ t, offset, disc, radius, strong }: { t: SharedValue<number>; offset: number; disc: number; radius: number; strong: boolean }) {
  const style = useAnimatedStyle(() => {
    const p = (t.value + offset) % 1;
    return { opacity: (1 - p) * (strong ? 0.5 : 0.32), transform: [{ scale: 1 + p * 0.6 }] };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", width: disc, height: disc, borderRadius: radius, borderWidth: disc > 40 ? 1.5 : 1 }, style]}
      className="border-accent"
    />
  );
}

export function HeroAiLogo({ size = "hero", thinking = false, pulseKey }: { size?: HeroAiLogoSize; thinking?: boolean; pulseKey?: number }) {
  const reduceMotion = useReducedMotion();
  const { disc, mark } = SIZES[size];
  const brand = size !== "avatar";
  // The main logo's tile corners, scaled; the AI disc is round.
  const radius = brand ? (disc * TILE_RADIUS) / TILE : disc / 2;
  const breathe = useSharedValue(0);
  const ripple = useSharedValue(0);
  const pulse = useSharedValue(0);
  const lastPulse = useRef(pulseKey);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(breathe);
      breathe.value = 0;
      return;
    }
    breathe.value = withRepeat(withTiming(1, { duration: BREATHE_HALF_MS, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(breathe);
  }, [reduceMotion, breathe]);

  useEffect(() => {
    cancelAnimation(ripple);
    ripple.value = 0;
    if (reduceMotion) return;
    ripple.value = withRepeat(withTiming(1, { duration: thinking ? RIPPLE_THINKING_MS : RIPPLE_IDLE_MS, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(ripple);
  }, [reduceMotion, thinking, ripple]);

  useEffect(() => {
    if (pulseKey === lastPulse.current) return;
    lastPulse.current = pulseKey;
    if (reduceMotion) return;
    pulse.value = withSequence(withTiming(1, { duration: motion.normal }), withSpring(0, spring));
  }, [pulseKey, reduceMotion, pulse]);

  const discStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + breathe.value * 0.04 + pulse.value * 0.08 }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: thinking ? 1 : 0.6 + breathe.value * 0.4 }));

  const halo = disc * 0.45;
  return (
    <View
      style={{ width: disc, height: disc }}
      className="items-center justify-center"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View pointerEvents="none" style={[{ position: "absolute", top: -halo, left: -halo, right: -halo, bottom: -halo }, glowStyle]}>
        <GradientGlow />
      </Animated.View>
      {reduceMotion ? null : (
        <>
          <Ring t={ripple} offset={0} disc={disc} radius={radius} strong={thinking} />
          <Ring t={ripple} offset={0.5} disc={disc} radius={radius} strong={thinking} />
        </>
      )}
      <Animated.View style={[{ width: disc, height: disc, borderRadius: radius }, discStyle]} className="items-center justify-center overflow-hidden">
        {brand ? (
          <BrandMark size={disc} />
        ) : (
          <>
            <GradientFill />
            <AiMark px={mark} />
          </>
        )}
      </Animated.View>
    </View>
  );
}

/** A still 24 px mark beside assistant messages: the gradient disc and the mark, with no loops. */
export function AssistantAvatar() {
  return (
    <View
      className="size-6 items-center justify-center overflow-hidden rounded-full"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <GradientFill />
      <AiMark px={14} />
    </View>
  );
}
