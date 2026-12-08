import { useId } from "react";
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { shield, SHIELD_ON_TILE, shieldPaths, TILE, TILE_RADIUS } from "@/shared/brand/mark";
import { useThemeColor } from "@/shared/hooks/useThemeColor";

export type BrandMarkProps = {
  size: number;
  /** Build stages, for the design system anatomy row. */
  layers?: "tile" | "glow" | "full";
};

/** The AgentDesk mark: near-black tile, blue under-glow, white shield with a brand-glow node (plan 57). */
export function BrandMark({ size, layers = "full" }: BrandMarkProps) {
  const ink = useThemeColor("brand-ink");
  const glow = useThemeColor("brand-glow");
  const onInk = useThemeColor("brand-on-ink");
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${TILE} ${TILE}`}>
      <Defs>
        <LinearGradient id={`${id}glow`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.55" stopColor={glow} stopOpacity={0} />
          <Stop offset="0.9" stopColor={glow} stopOpacity={0.55} />
          <Stop offset="1" stopColor={glow} stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id={`${id}rim`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={onInk} stopOpacity={0.22} />
          <Stop offset="0.3" stopColor={onInk} stopOpacity={0} />
        </LinearGradient>
      </Defs>

      <Rect width={TILE} height={TILE} rx={TILE_RADIUS} fill={ink} />
      {layers !== "tile" ? (
        <Rect width={TILE} height={TILE} rx={TILE_RADIUS} fill={`url(#${id}glow)`} />
      ) : null}
      <Rect
        x={0.5}
        y={0.5}
        width={TILE - 1}
        height={TILE - 1}
        rx={TILE_RADIUS - 0.5}
        fill="none"
        stroke={`url(#${id}rim)`}
        strokeWidth={1}
      />

      {layers === "full" ? (
        <G transform={SHIELD_ON_TILE}>
          {shieldPaths.map((d) => (
            <Path key={d} d={d} fill={onInk} stroke={onInk} strokeWidth={shield.round} strokeLinejoin="round" />
          ))}
          <Circle cx={shield.node.cx} cy={shield.node.cy} r={shield.node.r} fill={glow} />
        </G>
      ) : null}
    </Svg>
  );
}
