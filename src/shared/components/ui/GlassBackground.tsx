import { useId } from "react";
import { View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";

/** Dark auth backdrop: near-black violet with a cool glow top left and a warm glow bottom left. */
export function GlassBackground({ className }: { className?: string }) {
  const cool = useThemeColor("glass-glow-cool");
  const warm = useThemeColor("glass-glow-warm");
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      className={cn("absolute inset-0 bg-glass-bg", className)}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          {/* `r` only: web SVG ignores rx/ry. The box is stretched, so each glow is an ellipse. */}
          <RadialGradient id={`${id}cool`} cx="0" cy="0.15" r="0.85" fx="0" fy="0.15">
            <Stop offset="0" stopColor={cool} stopOpacity={0.6} />
            <Stop offset="0.45" stopColor={cool} stopOpacity={0.22} />
            <Stop offset="1" stopColor={cool} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}warm`} cx="0" cy="1" r="0.75" fx="0" fy="1">
            <Stop offset="0" stopColor={warm} stopOpacity={0.45} />
            <Stop offset="0.45" stopColor={warm} stopOpacity={0.15} />
            <Stop offset="1" stopColor={warm} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100" height="100" fill={`url(#${id}cool)`} />
        <Rect width="100" height="100" fill={`url(#${id}warm)`} />
      </Svg>
    </View>
  );
}
