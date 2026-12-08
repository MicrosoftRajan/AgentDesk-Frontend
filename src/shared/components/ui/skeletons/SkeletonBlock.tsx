import { useId } from "react";
import type { LayoutChangeEvent } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { useTheme } from "@/shared/theme";

import { useShimmerProgress } from "./ShimmerClock";
import { BAND_RATIO, bandTranslate } from "./shimmer";
import { blockClass, type SkeletonProps } from "./types";

/** The soft highlight that sweeps across a block: transparent → highlight → transparent. */
function Band({ id }: { id: string }) {
  // Close to the base in both themes so the sweep stays subtle: white on #F5F5F7, #38383A on #2C2C2E.
  const highlight = useThemeColor(useTheme().resolved === "dark" ? "border" : "surface");
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={highlight} stopOpacity={0} />
          <Stop offset="0.5" stopColor={highlight} stopOpacity={0.9} />
          <Stop offset="1" stopColor={highlight} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Placeholder block shown while real data loads. A soft shimmer sweeps across; still under Reduce Motion. */
export function Skeleton({ className, width, height, radius, circle, style }: SkeletonProps) {
  const progress = useShimmerProgress();
  const blockWidth = useSharedValue(0);
  const id = `skeleton${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  // Width lives in a shared value: measuring never re-renders React.
  const onLayout = (e: LayoutChangeEvent) => {
    blockWidth.value = e.nativeEvent.layout.width;
  };

  const bandStyle = useAnimatedStyle(() => ({
    width: blockWidth.value * BAND_RATIO,
    transform: [{ translateX: progress ? bandTranslate(progress.value, blockWidth.value) : 0 }],
  }));

  return (
    <Animated.View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={progress ? onLayout : undefined}
      style={[width !== undefined || height !== undefined ? { width, height } : null, style]}
      className={blockClass({ className, radius, circle, height })}
    >
      {progress ? (
        <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, bottom: 0, left: 0 }, bandStyle]}>
          <Band id={id} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
