import { useId } from "react";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useThemeColor } from "@/shared/hooks/useThemeColor";

/**
 * Plan 69: a decorative fill behind phone content, from token colours only, so it follows the theme.
 * soft: accent-soft fading into the canvas (top of a screen). hero: accent to accent-pressed (a
 * filled card with on-accent text, an existing contrast pair).
 */
export function PhoneGradient({ tone }: { tone: "soft" | "hero" }) {
  const accent = useThemeColor("accent");
  const pressed = useThemeColor("accent-pressed");
  const soft = useThemeColor("accent-soft");
  const canvas = useThemeColor("canvas");
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  const hero = tone === "hero";
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute inset-0"
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`${id}g`} x1="0" y1="0" x2={hero ? "1" : "0"} y2="1">
            {hero
              ? [<Stop key="a" offset="0" stopColor={accent} />, <Stop key="b" offset="1" stopColor={pressed} />]
              : [
                  <Stop key="a" offset="0" stopColor={soft} />,
                  <Stop key="b" offset="0.7" stopColor={soft} stopOpacity={0.45} />,
                  <Stop key="c" offset="1" stopColor={canvas} />,
                ]}
          </LinearGradient>
        </Defs>
        <Rect width="100" height="100" fill={`url(#${id}g)`} />
      </Svg>
    </View>
  );
}
