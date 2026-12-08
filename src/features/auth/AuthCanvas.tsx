import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { GlassBackground, Icon, Reveal, Text } from "@/shared/components/ui";

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

/** Dark glass frame shared by sign-in and sign-up. */
export function AuthCanvas({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <Reveal>
      <View className="flex-1 bg-glass-bg">
        <StatusBar style="light" />
        <GlassBackground />
        <ScrollView
          className="flex-1"
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="w-full max-w-[480px] grow gap-6 self-center px-5 pb-safe pt-safe"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={goBack}
            className="mt-2 size-11 items-center justify-center self-start rounded-full bg-glass-fill active:bg-glass-fill-strong"
          >
            <Icon name="chevron-left" tone="glass" />
          </Pressable>
          <View className="gap-2">
            <Text accessibilityRole="header" variant="h3" tone="glass">
              {title}
            </Text>
            <Text variant="body-sm" tone="glassMuted">
              {subtitle}
            </Text>
          </View>
          <View className="gap-5">{children}</View>
        </ScrollView>
      </View>
    </Reveal>
  );
}
