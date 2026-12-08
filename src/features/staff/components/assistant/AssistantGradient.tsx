import { useId } from "react";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { Icon } from "@/shared/components/ui";
import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { useTheme } from "@/shared/theme";

/* AgentDesk AI's active colour (plan 37): brand blue → blue-indigo → indigo, from existing tokens
only (`accent` → `glass-glow-cool` → `glass-glow-warm`). In dark mode `accent` is the brighter
blue, so the same tokens read richer. White (`on-accent`) sits on top. */

const svgFill = { position: "absolute", top: 0, left: 0 } as const;

function useSvgId(suffix: string) {
  return `${useId().replace(/[^a-zA-Z0-9]/g, "")}${suffix}`;
}

/** Fills its (absolutely positioned) parent with the left-to-right gradient. */
export function GradientFill() {
  const from = useThemeColor("accent");
  const mid = useThemeColor("glass-glow-cool");
  const to = useThemeColor("glass-glow-warm");
  const id = useSvgId("fill");
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={svgFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={from} />
          <Stop offset="0.5" stopColor={mid} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
}

/** A soft halo that fades out to nothing at its edges. Subtle in light mode, a little stronger in dark. */
export function GradientGlow() {
  const blue = useThemeColor("accent");
  const indigo = useThemeColor("glass-glow-warm");
  const peak = useTheme().resolved === "dark" ? 0.35 : 0.25;
  const id = useSvgId("glow");
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={svgFill}>
      <Defs>
        <RadialGradient id={id} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
          <Stop offset="0.45" stopColor={indigo} stopOpacity={peak} />
          <Stop offset="0.7" stopColor={blue} stopOpacity={peak * 0.4} />
          <Stop offset="1" stopColor={blue} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
}

/** The sparkle in the assistant's header: a gradient disc, so the active colour stays visible while it is open. */
export function SparkleBadge() {
  return (
    <View className="size-8 items-center justify-center" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View pointerEvents="none" className="absolute -inset-1.5">
        <GradientGlow />
      </View>
      <View className="absolute inset-0 overflow-hidden rounded-full">
        <GradientFill />
      </View>
      <Icon name="ai" size="sm" tone="onAccent" />
    </View>
  );
}
