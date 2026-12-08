import { useState } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

import { Button, Text } from "@/shared/components/ui";
import { motion, spring } from "@/shared/theme";

const DOT = 24;

export function MotionDemo({
  kind,
  label,
  use,
}: {
  kind: "fast" | "normal" | "slow" | "splash" | "spring";
  label: string;
  use: string;
}) {
  const [track, setTrack] = useState(0);
  const [atEnd, setAtEnd] = useState(false);
  const x = useSharedValue(0);
  const dotStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const play = () => {
    const target = atEnd ? 0 : Math.max(track - DOT, 0);
    x.value = kind === "spring" ? withSpring(target, spring) : withTiming(target, { duration: motion[kind] });
    setAtEnd(!atEnd);
  };

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <View>
          <Text variant="label">{label}</Text>
          <Text variant="caption">{use}</Text>
        </View>
        <Button title="Play" size="sm" variant="secondary" accessibilityLabel={`Play ${label}`} onPress={play} />
      </View>
      <View
        className="h-8 justify-center rounded-full bg-surface-secondary px-1"
        onLayout={(e) => setTrack(e.nativeEvent.layout.width - 8)}
      >
        <Animated.View style={dotStyle}>
          <View className="size-6 rounded-full bg-accent" />
        </Animated.View>
      </View>
    </View>
  );
}
