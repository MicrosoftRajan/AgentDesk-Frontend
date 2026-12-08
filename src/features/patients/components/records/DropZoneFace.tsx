import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Icon, Text } from "@/shared/components/ui";
import { timingFast, timingStandard } from "@/shared/components/ui/motion-presets";
import { cn } from "@/shared/lib/cn";

/* Plan 50: what the drop zone looks like, shared by the phone and web versions. A file dragged
over it (web) lifts it slightly, tints it and pulses the cloud; a refused file shakes it once.
Only transform and opacity animate, and nothing moves when Reduce Motion is on. */

export type DropZoneFaceProps = {
  /** A file is being dragged over the zone (web only). */
  active: boolean;
  /** Bumped each time a file is refused, to shake once. */
  shakeKey: number;
  /** Why the last file was refused, shown under the hint. */
  error: string | null;
  web: boolean;
};

export function DropZoneFace({ active, shakeKey, error, web }: DropZoneFaceProps) {
  const reduce = useReducedMotion();
  const lift = useSharedValue(0);
  const shake = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduce) return;
    lift.value = withTiming(active ? 1 : 0, timingStandard);
    pulse.value = active
      ? withRepeat(withSequence(withTiming(1.12, timingStandard), withTiming(1, timingStandard)), -1)
      : withTiming(1, timingFast);
  }, [active, reduce, lift, pulse]);

  useEffect(() => {
    if (reduce || shakeKey === 0) return;
    shake.value = withSequence(
      withTiming(-8, timingFast),
      withTiming(8, timingFast),
      withTiming(-5, timingFast),
      withTiming(0, timingFast),
    );
  }, [shakeKey, reduce, shake]);

  const zoneStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }, { scale: 1 + lift.value * 0.02 }],
  }));
  const tintStyle = useAnimatedStyle(() => ({ opacity: reduce ? (active ? 1 : 0) : lift.value }));
  const cloudStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  return (
    <Animated.View
      style={zoneStyle}
      className={cn(
        "items-center gap-3 overflow-hidden rounded-xl border-2 border-dashed px-5 py-8 native:corner-squircle",
        error ? "border-danger" : active ? "border-accent" : "border-border",
      )}
    >
      <Animated.View pointerEvents="none" style={tintStyle} className="absolute inset-0 bg-accent-soft" />
      <Animated.View style={cloudStyle} className="size-14 items-center justify-center rounded-full bg-accent-soft">
        <Icon name="upload" size="lg" tone="accent" />
      </Animated.View>
      <View className="items-center gap-1">
        <Text variant="label" className="text-center">
          {active ? "Drop it here" : web ? "Drag and drop your file here" : "Choose a file to upload"}
        </Text>
        <Text variant="body-sm" tone="secondary" className="text-center">
          {web ? "or click to select a file" : "Tap to pick a PDF or photo"}
        </Text>
      </View>
      {error ? (
        <Text accessibilityRole="alert" variant="body-sm" tone="danger" className="text-center">
          {error}
        </Text>
      ) : null}
    </Animated.View>
  );
}
