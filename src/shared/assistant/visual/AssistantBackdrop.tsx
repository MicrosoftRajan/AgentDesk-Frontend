import { useEffect, useId } from "react";
import { View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";
import { useTheme, type ColorToken } from "@/shared/theme";

/* The moving colour behind AgentDesk AI (plan 36d). Four soft radial glows drift, grow, turn and
brighten on loops of different lengths, so the blend never visibly repeats.
- Colours are existing design tokens only: pastel glows on the light canvas, blue and purple glows
  on the deep glass background in dark mode.
- Only transform runs on the UI thread; the SVG is drawn once.
- Still when Reduce Motion is on. It is mounted only while the assistant is open, and its loops
  are cancelled on unmount. */

type Glow = {
  token: ColorToken;
  /** Peak opacity at the centre. */
  opacity: number;
  /** Top-left corner as a share of the screen width and height. */
  x: number;
  y: number;
  /** Diameter as a share of the longer screen side. */
  size: number;
  /** Drift over one loop, as a share of the screen. */
  dx: number;
  dy: number;
  duration: number;
};

/* 2026-12-14 (user request: make the gradient visibly animated): loops shortened from 16–22 s to
7–11 s and the drift roughly doubled, so the colours clearly travel across the screen. */
const LIGHT: readonly Glow[] = [
  { token: "hero-from", opacity: 0.6, x: -0.2, y: -0.2, size: 0.85, dx: 0.3, dy: 0.22, duration: 9_000 },
  { token: "hero-to", opacity: 0.55, x: 0.5, y: -0.05, size: 0.8, dx: -0.28, dy: 0.3, duration: 11_000 },
  { token: "accent-soft", opacity: 1, x: -0.05, y: 0.5, size: 0.9, dx: 0.28, dy: -0.26, duration: 7_000 },
  { token: "info", opacity: 0.18, x: 0.55, y: 0.55, size: 0.7, dx: -0.3, dy: -0.2, duration: 10_000 },
];

const DARK: readonly Glow[] = [
  { token: "glass-glow-warm", opacity: 0.55, x: -0.2, y: -0.2, size: 0.85, dx: 0.3, dy: 0.22, duration: 9_000 },
  { token: "glass-glow-cool", opacity: 0.45, x: 0.5, y: -0.05, size: 0.8, dx: -0.28, dy: 0.3, duration: 11_000 },
  { token: "brand-glow", opacity: 0.3, x: -0.05, y: 0.5, size: 0.9, dx: 0.28, dy: -0.26, duration: 7_000 },
  { token: "info", opacity: 0.4, x: 0.55, y: 0.55, size: 0.7, dx: -0.3, dy: -0.2, duration: 10_000 },
];

function useLoop(duration: number, animate: boolean): SharedValue<number> {
  const t = useSharedValue(0);
  useEffect(() => {
    if (!animate) {
      cancelAnimation(t);
      t.value = 0;
      return;
    }
    t.value = withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(t);
  }, [animate, duration, t]);
  return t;
}

function GlowBlob({ glow, width, height, animate }: { glow: Glow; width: number; height: number; animate: boolean }) {
  const color = useThemeColor(glow.token);
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const t = useLoop(glow.duration, animate);
  const size = Math.max(width, height) * glow.size;

  const motionStyle = useAnimatedStyle(() => ({
    // Each glow also brightens and dims as it travels, so the blend keeps shifting.
    opacity: 0.7 + t.value * 0.3,
    transform: [
      { translateX: t.value * glow.dx * width },
      { translateY: t.value * glow.dy * height },
      { scale: 1 + t.value * 0.3 },
      { rotate: `${t.value * 90}deg` },
    ],
  }));

  return (
    <Animated.View style={[{ position: "absolute", left: glow.x * width, top: glow.y * height, width: size, height: size }, motionStyle]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          {/* Off-centre focus, so the turn is visible as the colour shifts inside the glow. */}
          <RadialGradient id={id} cx="50" cy="50" r="50" fx="38" fy="40" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={color} stopOpacity={glow.opacity} />
            <Stop offset="0.55" stopColor={color} stopOpacity={glow.opacity * 0.4} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="50" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

export function AssistantBackdrop() {
  const { width, height } = useWindowDimensions();
  const dark = useTheme().resolved === "dark";
  const animate = !useReducedMotion();
  const glows = dark ? DARK : LIGHT;

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      className={cn("absolute inset-0 overflow-hidden", dark ? "bg-glass-bg" : "bg-canvas")}
    >
      {glows.map((glow, i) => (
        <GlowBlob key={i} glow={glow} width={width} height={height} animate={animate} />
      ))}
    </View>
  );
}
