import { View, type LayoutChangeEvent } from "react-native";

import { Card, Text } from "@/shared/components/ui";
import { motion } from "@/shared/theme";

import { MotionDemo } from "./MotionDemo";
import { Section } from "./Section";

const demos = [
  { key: "fast", label: `fast · ${motion.fast}ms`, use: "Press and toggle feedback" },
  { key: "normal", label: `normal · ${motion.normal}ms`, use: "Hover, element enter and exit" },
  { key: "slow", label: `slow · ${motion.slow}ms`, use: "Modals, sheets, screens" },
  { key: "splash", label: `splash · ${motion.splash}ms`, use: "Launch reveal only" },
  { key: "spring", label: "spring", use: "Cards settling into place" },
] as const;

export function MotionSection({ onLayout }: { onLayout?: (e: LayoutChangeEvent) => void }) {
  return (
    <Section
      title="Motion"
      description="Durations from tokens.json (via src/shared/theme/motion.ts) and one spring. Everything holds still when Reduce Motion is on. Tap Play to feel each one."
      onLayout={onLayout}
    >
      <Card className="gap-5">
        {demos.map((d) => (
          <MotionDemo key={d.key} kind={d.key} label={d.label} use={d.use} />
        ))}
      </Card>
      <Card className="gap-3">
        <Text variant="h4">Ambient</Text>
        <View>
          <Text variant="label">ambientBreathe · {motion.ambientBreathe}ms</Text>
          <Text variant="caption">One full fade cycle of the motion watermark</Text>
        </View>
        <View>
          <Text variant="label">ambientSweep · {motion.ambientSweep}ms</Text>
          <Text variant="caption">Time between light sweeps (see Brand)</Text>
        </View>
        <Text variant="caption">
          Ambient motion stops when Reduce Motion is on or the screen is not focused.
        </Text>
      </Card>
    </Section>
  );
}
