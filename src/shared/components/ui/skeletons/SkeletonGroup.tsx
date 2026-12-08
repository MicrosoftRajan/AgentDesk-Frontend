import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import { ShimmerClockProvider } from "./ShimmerClock";

export type SkeletonGroupProps = {
  /** What is loading, for screen readers: "Loading appointments". Never a name or other personal data. */
  label: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Wraps a screen's or section's skeleton: one element for screen readers ("Loading …", busy),
 * and one shared shimmer clock for every block inside, so the screen runs a single animation loop.
 */
export function SkeletonGroup({ label, className, style, children }: SkeletonGroupProps) {
  return (
    <View accessible accessibilityLabel={label} aria-busy className={className} style={style}>
      <ShimmerClockProvider>{children}</ShimmerClockProvider>
    </View>
  );
}
