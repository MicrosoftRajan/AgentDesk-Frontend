import { useIsFocused } from "expo-router";
import { useEffect, useId, useState } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { shield, shieldPaths } from "@/shared/brand/mark";
import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";
import { motion } from "@/shared/theme";

const AnimatedRect = Animated.createAnimatedComponent(Rect);

// Crop of the 48-unit tile that holds the shield (plan 57).
const VIEW = shield.bounds;
// The shield's split is vertical; the light band runs parallel to it.
const SPLIT_ANGLE = 0;
const BAND = { width: 5, from: 2, to: 42 };
const SWEEP_MS = 1600;

const glyph = shieldPaths;

const tones = {
  onAccent: { color: "on-accent", line: 0.16, band: 0.24 },
  accent: { color: "accent", line: 0.1, band: 0.16 },
} as const;

export type MotionWatermarkProps = {
  tone?: keyof typeof tones;
  /** Holds the watermark still, e.g. for a demo toggle. */
  paused?: boolean;
  className?: string;
};

/**
 * Large, faint AgentDesk shield outline for hero surfaces: a slow fade plus a periodic light sweep.
 * Still when Reduce Motion is on, when paused, or when its screen is not focused.
 */
export function MotionWatermark({ tone = "onAccent", paused = false, className }: MotionWatermarkProps) {
  const t = tones[tone];
  const color = useThemeColor(t.color);
  const reduceMotion = useReducedMotion();
  const focused = useIsFocused();
  const animate = !reduceMotion && !paused && focused;
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [height, setHeight] = useState(0);

  const breathe = useSharedValue(0.5);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (!animate) {
      cancelAnimation(breathe);
      cancelAnimation(sweep);
      breathe.value = 0.5;
      sweep.value = 0;
      return;
    }
    breathe.value = 0;
    breathe.value = withRepeat(
      withTiming(1, { duration: motion.ambientBreathe / 2, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    sweep.value = 0;
    sweep.value = withRepeat(
      withSequence(
        withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.quad) }),
        withDelay(motion.ambientSweep - SWEEP_MS, withTiming(0, { duration: 0 })),
      ),
      -1,
    );
    return () => {
      cancelAnimation(breathe);
      cancelAnimation(sweep);
    };
  }, [animate, breathe, sweep]);

  const fade = useAnimatedStyle(() => ({ opacity: 0.6 + 0.4 * breathe.value }));
  const bandProps = useAnimatedProps(() => ({
    x: BAND.from + (BAND.to - BAND.from) * sweep.value,
  }));

  const size = height * 1.05;
  const width = (size * VIEW.w) / VIEW.h;

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      className={cn("absolute inset-0", className)}
      onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
    >
      {size > 0 ? (
        <Animated.View
          style={[
            fade,
            {
              position: "absolute",
              right: -width * 0.2,
              bottom: -size * 0.25,
              width,
              height: size,
            },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}>
            <Defs>
              <ClipPath id={`${id}clip`}>
                {glyph.map((d) => (
                  <Path key={d} d={d} />
                ))}
              </ClipPath>
              <LinearGradient id={`${id}band`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={color} stopOpacity={0} />
                <Stop offset="0.5" stopColor={color} stopOpacity={1} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>

            {glyph.map((d) => (
              <Path
                key={d}
                d={d}
                fill="none"
                stroke={color}
                strokeOpacity={t.line}
                strokeWidth={1.5}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}

            {animate ? (
              <G clipPath={`url(#${id}clip)`}>
                <G transform={`rotate(${SPLIT_ANGLE} 24 24)`}>
                  <AnimatedRect
                    animatedProps={bandProps}
                    y={-10}
                    width={BAND.width}
                    height={68}
                    fill={`url(#${id}band)`}
                    fillOpacity={t.band}
                  />
                </G>
              </G>
            ) : null}
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}
