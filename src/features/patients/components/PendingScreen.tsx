import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";

import { Badge, Button, Icon, Text } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";
import { returnTo } from "@/shared/lib/navigate";

export type PendingScreenProps = {
  icon: IconName;
  title: string;
  /** What this screen will do once it ships. Never implies it works today. */
  description: string;
  /** "soon": the feature has no backend yet. "next": the API exists; the screen is the next plan. */
  stage: "soon" | "next";
  children?: ReactNode;
};

/** An honest destination for a screen that is not built yet. */
export function PendingScreen({ icon, title, description, stage, children }: PendingScreenProps) {
  return (
    <ScrollView className="flex-1" contentContainerClassName="grow items-center justify-center px-6 py-12">
      <View className="w-full max-w-[440px] items-center gap-5">
        <View className="size-16 items-center justify-center rounded-full bg-surface-secondary">
          <Icon name={icon} size="lg" tone="secondary" />
        </View>
        <Badge label={stage === "soon" ? "Coming soon" : "In development"} tone={stage === "soon" ? "neutral" : "accent"} />
        <View className="items-center gap-2">
          <Text variant="h3" accessibilityRole="header" className="text-center">
            {title}
          </Text>
          <Text variant="body" tone="secondary" className="text-center">
            {description}
          </Text>
        </View>
        {children}
        <Button title="Back to Overview" variant="secondary" onPress={() => returnTo("/patient")} />
      </View>
    </ScrollView>
  );
}

/** Echoes a value the user brought along (search text, chosen prompt) so nothing is silently lost. */
export function CarriedValue({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-full gap-1 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
      <Text variant="caption">{label}</Text>
      <Text variant="body">{`“${value}”`}</Text>
    </View>
  );
}
