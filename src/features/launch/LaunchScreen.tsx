import { colorValue } from "@agentdesk/design-tokens";
import { useEffect, useReducer } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { ClipPath, Defs, G, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { SHIELD_ON_TILE, shieldPaths, TILE } from "@/shared/brand/mark";
import { BrandMark, Text } from "@/shared/components/ui";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { spring } from "@/shared/theme";

import {
  entranceMs,
  EXIT_MS,
  FILL_CREEP_MS,
  FILL_ENTER,
  FILL_ENTER_MS,
  FILL_FINISH_MS,
  FILL_HOLD,
  initialLaunch,
  LAUNCH_STATUS,
  LAUNCH_STATUS_SLOW,
  LAUNCH_TAGLINE,
  launchMarkSize,
  launchReducer,
  SLOW_AFTER_MS,
  waterPath,
  WAVE_MS,
} from "./launch-model";

export type LaunchScreenProps = {
  /** Startup work has settled (auth restored, theme known). */
  ready: boolean;
  /** Called once the exit fade has finished; the caller unmounts the screen. */
  onDone: () => void;
};

/* Fixed brand colour for the water and the halo; the background follows the theme (bg-canvas). */
const WATER = colorValue("brand-glow", "light");

const sine = Easing.inOut(Easing.sin);
const rise = Easing.bezier(0.2, 0, 0, 1);
const settle = Easing.out(Easing.cubic);

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Animated launch screen (plan 61, revision 2). Native twin of LaunchScreen.web.tsx. */
export function LaunchScreen({ ready, onDone }: LaunchScreenProps) {
  const reduce = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const size = launchMarkSize(width, height);
  const [state, dispatch] = useReducer(launchReducer, initialLaunch);

  const screen = useSharedValue(1);
  const mark = useSharedValue(0);
  const scale = useSharedValue(reduce ? 1 : 0.85);
  const float = useSharedValue(0);
  const glow = useSharedValue(0);
  const name = useSharedValue(0);
  const tagline = useSharedValue(0);
  const footer = useSharedValue(0);
  const level = useSharedValue(0);
  const phase = useSharedValue(0);

  useEffect(() => {
    if (ready) dispatch({ type: "ready" });
  }, [ready]);

  useEffect(() => {
    const entered = setTimeout(() => dispatch({ type: "entered" }), entranceMs(reduce));
    const slow = setTimeout(() => dispatch({ type: "slow" }), SLOW_AFTER_MS);
    return () => {
      clearTimeout(entered);
      clearTimeout(slow);
    };
  }, [reduce]);

  useEffect(() => {
    const fade = (ms: number) => ({ duration: reduce ? 200 : ms, easing: rise });
    mark.value = withTiming(1, fade(400));
    name.value = withDelay(reduce ? 0 : 250, withTiming(1, fade(400)));
    tagline.value = withDelay(reduce ? 0 : 330, withTiming(1, fade(400)));
    footer.value = withDelay(reduce ? 0 : 450, withTiming(1, fade(400)));
    if (reduce) {
      scale.value = 1;
      level.value = FILL_HOLD;
      glow.value = withTiming(0.2, fade(400));
    } else {
      scale.value = withSpring(1, spring);
      float.value = withDelay(500, withRepeat(withTiming(1, { duration: 1600, easing: sine }), -1, true));
      // Fade up, then breathe softly behind the mark.
      glow.value = withSequence(
        withTiming(0.18, fade(400)),
        withRepeat(withTiming(0.32, { duration: 1200, easing: sine }), -1, true),
      );
      // Water: rises quickly, then creeps toward FILL_HOLD while startup works. Never a percentage.
      level.value = withDelay(
        200,
        withSequence(
          withTiming(FILL_ENTER, { duration: FILL_ENTER_MS, easing: settle }),
          withTiming(FILL_HOLD, { duration: FILL_CREEP_MS, easing: settle }),
        ),
      );
      phase.value = withRepeat(withTiming(1, { duration: WAVE_MS, easing: Easing.linear }), -1, false);
    }
    const all = [mark, scale, float, glow, name, tagline, footer, level, phase];
    return () => all.forEach((v) => cancelAnimation(v));
  }, [reduce, mark, scale, float, glow, name, tagline, footer, level, phase]);

  useEffect(() => {
    if (state.phase !== "leaving") return;
    // Fill the shield to the top, then fade the whole screen away.
    level.value = reduce ? 1 : withTiming(1, { duration: FILL_FINISH_MS, easing: settle });
    screen.value = withDelay(
      reduce ? 0 : FILL_FINISH_MS,
      withTiming(0, { duration: EXIT_MS, easing: rise }, (finished) => {
        if (finished) scheduleOnRN(dispatch, { type: "left" });
      }),
    );
  }, [state.phase, screen, level, reduce]);

  useEffect(() => {
    if (state.phase === "done") onDone();
  }, [state.phase, onDone]);

  const screenStyle = useAnimatedStyle(() => ({ opacity: screen.value }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  const markStyle = useAnimatedStyle(() => ({
    opacity: mark.value,
    transform: [{ translateY: float.value * -3 }, { scale: scale.value }],
  }));
  const nameStyle = useRiseStyle(name, reduce);
  const taglineStyle = useRiseStyle(tagline, reduce);
  const footerStyle = useAnimatedStyle(() => ({ opacity: footer.value }));
  const halo = size * 2.6;
  const status = state.slow ? LAUNCH_STATUS_SLOW : LAUNCH_STATUS;

  return (
    <Animated.View
      className="bg-canvas"
      style={[StyleSheet.absoluteFill, screenStyle]}
      pointerEvents={state.phase === "showing" ? "auto" : "none"}
      accessible
      accessibilityViewIsModal
      accessibilityRole="progressbar"
      accessibilityLabel={`AgentDesk. ${status}`}
      accessibilityLiveRegion="polite"
    >
      <View
        className="flex-1 items-center justify-center"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom, paddingHorizontal: 24 }}
      >
        <View style={{ width: size, height: size }} className="items-center justify-center">
          <Animated.View pointerEvents="none" style={[{ position: "absolute", width: halo, height: halo }, glowStyle]}>
            <Svg width={halo} height={halo}>
              <Defs>
                <RadialGradient id="launchGlow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={WATER} stopOpacity={1} />
                  <Stop offset="0.45" stopColor={WATER} stopOpacity={0.35} />
                  <Stop offset="1" stopColor={WATER} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect width={halo} height={halo} fill="url(#launchGlow)" />
            </Svg>
          </Animated.View>
          <Animated.View style={markStyle}>
            <BrandMark size={size} />
            <ShieldWater size={size} level={level} phase={phase} />
          </Animated.View>
        </View>

        <Animated.View style={[{ marginTop: 28 }, nameStyle]}>
          <Text variant="h3" className="text-center tracking-tight">
            AgentDesk
          </Text>
        </Animated.View>
        <Animated.View style={[{ marginTop: 6 }, taglineStyle]}>
          <Text variant="body-sm" tone="secondary" className="font-inter-medium text-center">
            {LAUNCH_TAGLINE}
          </Text>
        </Animated.View>
      </View>

      <Animated.View className="absolute left-0 right-0 items-center" style={[{ bottom: insets.bottom + 40 }, footerStyle]}>
        <Text variant="caption" tone="tertiary" className="text-center">
          {status}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Blue water inside the white shield, drawn over the unchanged BrandMark. It is clipped to the
 * shield's own paths (mark.ts), so the mark's shape never changes; a thin white rim stays at the
 * edge because the clip leaves out the mark's corner-softening stroke.
 */
function ShieldWater({ size, level, phase }: { size: number; level: SharedValue<number>; phase: SharedValue<number> }) {
  const back = useAnimatedProps(() => ({ d: waterPath(level.value, phase.value + 0.35, 0.7, 1) }));
  const front = useAnimatedProps(() => ({ d: waterPath(level.value, phase.value) }));

  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${TILE} ${TILE}`}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <Defs>
        <ClipPath id="launchShield">
          {shieldPaths.map((d) => (
            <Path key={d} d={d} />
          ))}
        </ClipPath>
      </Defs>
      <G transform={SHIELD_ON_TILE}>
        <G clipPath="url(#launchShield)">
          <AnimatedPath animatedProps={back} fill={WATER} fillOpacity={0.45} />
          <AnimatedPath animatedProps={front} fill={WATER} />
        </G>
      </G>
    </Svg>
  );
}

function useRiseStyle(value: SharedValue<number>, reduce: boolean) {
  return useAnimatedStyle(() => ({
    opacity: value.value,
    transform: [{ translateY: reduce ? 0 : (1 - value.value) * 8 }],
  }));
}
