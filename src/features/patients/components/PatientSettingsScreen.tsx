import { ScrollView, View } from "react-native";

import { Text } from "@/shared/components/ui";

import { ThemeSelector } from "@/shared/components/shell/ThemeSelector";

export function PatientSettingsScreen() {
  return (
    <ScrollView className="flex-1" contentContainerClassName="mx-auto w-full max-w-[560px] gap-8 px-5 py-8">
      <View className="gap-4">
        <View className="gap-1">
          <Text variant="h4" accessibilityRole="header">
            Appearance
          </Text>
          <Text variant="body-sm" tone="secondary">
            System follows your device. Your choice is remembered on this device.
          </Text>
        </View>
        <ThemeSelector variant="segmented" />
      </View>
    </ScrollView>
  );
}
