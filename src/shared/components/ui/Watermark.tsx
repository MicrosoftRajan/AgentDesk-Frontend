import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";

const loops = [
  "M -40 80 C 80 20 220 140 330 60 S 480 40 440 120",
  "M -60 190 C 60 120 160 260 260 200 C 340 150 300 90 240 120 C 180 150 260 260 460 230",
  "M -40 300 C 100 250 200 360 320 300 S 460 260 460 330",
  "M 60 -20 C 120 90 40 180 140 240 S 240 420 200 440",
  "M -20 385 C 120 335 260 425 420 365",
];

const dots = [
  { cx: 330, cy: 60, r: 9 },
  { cx: 260, cy: 200, r: 6 },
];

const tones = {
  onAccent: { color: "on-accent", line: 0.28, dot: 0.6 },
  accent: { color: "accent", line: 0.14, dot: 0.3 },
} as const;

export type WatermarkProps = {
  tone?: keyof typeof tones;
  className?: string;
};

/** AgentDesk loop-line watermark. Place it first inside a clipped surface (Card already clips). */
export function Watermark({ tone = "onAccent", className }: WatermarkProps) {
  const t = tones[tone];
  const color = useThemeColor(t.color);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      className={cn("absolute inset-0", className)}
    >
      <Svg width="100%" height="100%" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice">
        {loops.map((d) => (
          <Path
            key={d}
            d={d}
            fill="none"
            stroke={color}
            strokeOpacity={t.line}
            strokeWidth={1.5}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {dots.map((dot) => (
          <Circle key={`${dot.cx}-${dot.cy}`} {...dot} fill={color} fillOpacity={t.dot} />
        ))}
      </Svg>
    </View>
  );
}
