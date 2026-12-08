import { View, type LayoutChangeEvent } from "react-native";

import { Card, Text, type TextTone } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { typeRamp } from "../tokens";
import { Group, Section } from "./Section";

const tones: TextTone[] = ["default", "secondary", "tertiary", "accent", "success", "warning", "danger", "info"];

const weights = [
  { className: "font-inter", label: "Regular 400" },
  { className: "font-inter-medium", label: "Medium 500" },
  { className: "font-inter-semibold", label: "SemiBold 600" },
  { className: "font-inter-bold", label: "Bold 700" },
];

export function TypographySection({ onLayout }: { onLayout?: (e: LayoutChangeEvent) => void }) {
  return (
    <Section
      title="Typography"
      description="Inter, one static file per weight. Weight is picked by font family (font-inter-semibold), never fontWeight. Devanagari falls back to the system font."
      onLayout={onLayout}
    >
      <Card padding="none">
        {typeRamp.map((step, i) => (
          <View key={step.variant} className={cn("gap-1 px-4 py-3", i > 0 && "border-t border-border")}>
            <Text variant={step.variant} numberOfLines={1}>
              {step.variant === "body-sm" ? "Body small" : step.variant[0]!.toUpperCase() + step.variant.slice(1)}
            </Text>
            <Text variant="caption">
              {`text-${step.variant}`} · {step.spec} · {step.use}
            </Text>
          </View>
        ))}
      </Card>

      <Group title="Weights">
        <Card className="gap-2">
          {weights.map((w) => (
            <Text key={w.label} variant="body" className={w.className}>
              {`${w.label} · ${w.className}`}
            </Text>
          ))}
        </Card>
      </Group>

      <Group title="Tones">
        <View className="flex-row flex-wrap gap-x-4 gap-y-1">
          {tones.map((tone) => (
            <Text key={tone} variant="body-sm" tone={tone}>
              {tone}
            </Text>
          ))}
        </View>
      </Group>

      <Group title="Mixed scripts">
        <Text variant="body">Book a visit · मंगलवार को अपॉइंटमेंट बुक करें</Text>
      </Group>
    </Section>
  );
}
