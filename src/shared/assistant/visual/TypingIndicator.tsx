import { useEffect } from "react";
import { View } from "react-native";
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

import { HeroAiLogo } from "./HeroAiLogo";

/* Plan 71: "AgentDesk AI is replying". The small logo ripples faster while three dots light up in
turn. Reduce Motion: still dots. Mounted only while a reply is on its way. */

const CYCLE_MS = 1_200;

function Dot({ t, index }: { t: SharedValue<number>; index: number }) {
  const style = useAnimatedStyle(() => {
    const p = (t.value - index * 0.2 + 1) % 1;
    const lift = p < 0.4 ? Math.sin((p / 0.4) * Math.PI) : 0;
    return { opacity: 0.35 + lift * 0.65, transform: [{ translateY: -lift * 2 }] };
  });
  return <Animated.View style={style} className="size-1.5 rounded-full bg-text-secondary" />;
}

export function TypingIndicator() {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    t.value = withRepeat(withTiming(1, { duration: CYCLE_MS, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(t);
  }, [reduceMotion, t]);

  return (
    <View
      className="flex-row items-center gap-2 self-start"
      accessible
      accessibilityLabel="AgentDesk AI is replying"
      accessibilityLiveRegion="polite"
    >
      <HeroAiLogo size="avatar" thinking />
      <View className="h-9 flex-row items-center gap-1 rounded-2xl rounded-bl-md border border-border bg-surface/90 px-3.5">
        {[0, 1, 2].map((i) => (
          <Dot key={i} t={t} index={i} />
        ))}
      </View>
    </View>
  );
}
