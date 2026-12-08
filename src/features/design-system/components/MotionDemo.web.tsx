import { useEffect, useState } from "react";
import { View } from "react-native";
import { motion as Motion } from "framer-motion";

import { Button, Text } from "@/shared/components/ui";
import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { curves, motion, spring } from "@/shared/theme";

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
  "use no memo";
  const color = useThemeColor("accent");
  const [track, setTrack] = useState(0);
  const [atEnd, setAtEnd] = useState(false);
  const [node, setNode] = useState<unknown>(null);
  const target = atEnd ? Math.max(track - DOT, 0) : 0;

  useEffect(() => {
    const element = node as HTMLElement | null;
    if (!element) return;
    const measure = () => setTrack(Math.max(element.clientWidth - 8, DOT));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [node]);

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <View>
          <Text variant="label">{label}</Text>
          <Text variant="caption">{use}</Text>
        </View>
        <Button
          title="Play"
          size="sm"
          variant="secondary"
          accessibilityLabel={`Play ${label}`}
          onPress={() => setAtEnd((value) => !value)}
        />
      </View>
      <View
        ref={setNode}
        className="h-8 justify-center rounded-full bg-surface-secondary px-1"
      >
        <Motion.div
          animate={{ x: target }}
          transition={
            kind === "spring"
              ? { type: "spring", stiffness: spring.stiffness, damping: spring.damping, mass: spring.mass }
              : { duration: motion[kind] / 1000, ease: curves.emphasized }
          }
          style={{ width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: color }}
        />
      </View>
    </View>
  );
}
