import { View, type LayoutChangeEvent } from "react-native";

import { Card, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { radiusSteps, shadowSteps, spacingSteps } from "../tokens";
import { Section } from "./Section";

type SectionProps = { onLayout?: (e: LayoutChangeEvent) => void };

export function SpacingSection({ onLayout }: SectionProps) {
  return (
    <Section
      title="Spacing"
      description="4px grid: p-1 is 4px, p-5 is 20px. Use only these steps. Screen edges use px-5; related items gap-2 to gap-3, sections gap-6 to gap-8."
      onLayout={onLayout}
    >
      <Card className="gap-3">
        {spacingSteps.map((step) => (
          <View key={step.step} className="flex-row items-center gap-4">
            <Text variant="caption" className="w-20">
              {step.label}
            </Text>
            <View className="h-3 rounded-full bg-accent" style={{ width: step.px }} />
          </View>
        ))}
      </Card>
    </Section>
  );
}

export function RadiusSection({ onLayout }: SectionProps) {
  return (
    <Section
      title="Radius"
      description="Inputs md (12), standard cards lg (16), feature cards xl–2xl (20–24), modals xl (20), buttons full."
      onLayout={onLayout}
    >
      <View className="flex-row flex-wrap gap-4">
        {radiusSteps.map((step) => (
          <View key={step.name} className="items-center gap-2">
            <View
              className="size-18 border border-accent bg-accent-soft native:corner-squircle"
              style={{ borderRadius: step.px }}
            />
            <Text variant="caption">{step.label}</Text>
          </View>
        ))}
      </View>
    </Section>
  );
}

export function ShadowsSection({ onLayout }: SectionProps) {
  return (
    <Section title="Shadows" description="Neutral and quiet. Three levels only; borders do the work in dark mode." onLayout={onLayout}>
      <View className="gap-4">
        {shadowSteps.map((step) => (
          <View
            key={step.label}
            className={cn("gap-1 rounded-lg bg-surface p-5 native:corner-squircle", step.className)}
          >
            <Text variant="h4">{step.label}</Text>
            <Text variant="caption">
              {step.className} · {step.use}
            </Text>
          </View>
        ))}
      </View>
    </Section>
  );
}
