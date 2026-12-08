import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { BrandMark, Button, Card, Icon, Logo, MotionWatermark, Text, Watermark } from "@/shared/components/ui";
import { motion } from "@/shared/theme";

import { Group, Section } from "./Section";

export function BrandSection({ onLayout }: { onLayout?: (e: LayoutChangeEvent) => void }) {
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();

  return (
    <Section
      title="Brand"
      description="A near-black tile with a blue under-glow holds the AgentDesk shield. The gaps between its cap and its two legs leave a medical cross, the cap and legs read as an “A”, and one blue node marks the assistant. The mark is the same in light and dark mode."
      onLayout={onLayout}
    >
      <Group title="Mark">
        <Card className="gap-5">
          <View className="flex-row items-end gap-5">
            {[40, 72, 120].map((size) => (
              <BrandMark key={size} size={size} />
            ))}
          </View>
          <View className="flex-row items-end gap-4">
            {(["tile", "glow", "full"] as const).map((layers) => (
              <View key={layers} className="items-center gap-2">
                <BrandMark size={64} layers={layers} />
                <Text variant="caption">{layers}</Text>
              </View>
            ))}
          </View>
        </Card>
      </Group>

      <Group title="Logo variants">
        <Card className="flex-row flex-wrap items-end gap-x-8 gap-y-5">
          {(["full", "mark", "wordmark"] as const).map((variant) => (
            <View key={variant} className="gap-2">
              <Logo variant={variant} />
              <Text variant="caption">{variant}</Text>
            </View>
          ))}
        </Card>
      </Group>

      <Group title="Sizes · sm · md · lg">
        <Card className="gap-4">
          <Logo size="sm" />
          <Logo size="md" />
          <Logo size="lg" />
        </Card>
      </Group>

      <Group title="Motion watermark">
        <Card tone="accent" radius="2xl" padding="lg" className="min-h-56 justify-between gap-6">
          <MotionWatermark paused={paused} />
          <Logo tone="onAccent" size="sm" />
          <View className="gap-1">
            <Text variant="h3" tone="onAccent">
              {"<MotionWatermark />"}
            </Text>
            <Text variant="body-sm" tone="onAccent">
              {`${motion.ambientBreathe / 1000}s fade, light sweep every ${motion.ambientSweep / 1000}s. Hero surfaces only.`}
            </Text>
          </View>
        </Card>
        <View className="flex-row items-center gap-3">
          <Button
            title={paused ? "Play" : "Pause"}
            size="sm"
            variant="secondary"
            accessibilityLabel={paused ? "Play watermark" : "Pause watermark"}
            onPress={() => setPaused((p) => !p)}
          />
          {reduceMotion ? (
            <View className="flex-1 flex-row items-center gap-2">
              <Icon name="info" size="sm" tone="warning" />
              <Text variant="caption" tone="default" className="flex-1">
                Reduce Motion is on, so the watermark holds still.
              </Text>
            </View>
          ) : null}
        </View>
        <View className="min-h-40 justify-end gap-1 overflow-hidden rounded-xl border border-border bg-canvas p-5 native:corner-squircle">
          <MotionWatermark tone="accent" paused={paused} />
          <Text variant="h4">{'<MotionWatermark tone="accent" />'}</Text>
          <Text variant="caption">On the background, e.g. the welcome screen</Text>
        </View>
      </Group>

      <Group title="Loop-line pattern (static)">
        <Card tone="accent" radius="2xl" padding="lg" className="min-h-40 justify-end gap-1">
          <Watermark />
          <Text variant="h4" tone="onAccent">
            {"<Watermark />"}
          </Text>
          <Text variant="caption" tone="onAccent">
            {'Also available as tone="accent" for backgrounds'}
          </Text>
        </Card>
      </Group>
    </Section>
  );
}
