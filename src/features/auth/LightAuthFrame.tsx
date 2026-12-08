import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions, View } from "react-native";
import { StatusBar } from "expo-status-bar";

import { Icon, IconButton, Logo, Reveal, Text } from "@/shared/components/ui";

/** From this width the brand panel sits beside the form. */
const WIDE = 900;

/**
 * Always-light frame for sign-in, patient sign-up and first-time profile setup: the AgentDesk logo and a
 * keyboard-aware form column. Desktop splits into a brand panel and the form. Reset password keeps
 * the dark AuthCanvas.
 */
export function LightAuthFrame({
  title,
  subtitle,
  onBack,
  children,
}: {
  title: string;
  subtitle: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;

  const heading = (
    <View className="gap-2">
      <Text accessibilityRole="header" variant={wide ? "h1" : "h2"} tone="light">
        {title}
      </Text>
      <Text variant="body" tone="lightMuted">
        {subtitle}
      </Text>
    </View>
  );

  const back = onBack ? (
    <IconButton
      accessibilityLabel="Go back"
      variant="light"
      onPress={onBack}
      icon={<Icon name="chevron-left" tone="light" />}
    />
  ) : null;

  return (
    <View className="flex-1 bg-onboard-light-canvas">
      <StatusBar style="dark" />
      <Reveal>
        {/* iOS insets the scroll view itself; Android (edge-to-edge) needs the padding. */}
        <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "android" ? "padding" : undefined}>
          {wide ? (
            <View className="w-full max-w-[1200px] flex-1 flex-row self-center px-10">
              <View className="flex-1 justify-center gap-6 py-10 pr-12">
                <Logo size="lg" tone="light" />
                <Text variant="body" tone="lightMuted" className="max-w-[380px]">
                  Book, move or cancel your visits, and keep your care in one place.
                </Text>
              </View>
              <ScrollView
                className="flex-1"
                keyboardShouldPersistTaps="handled"
                contentContainerClassName="grow justify-center gap-8 py-10"
              >
                <View className="w-full max-w-[460px] gap-8 rounded-2xl border border-onboard-light-line bg-onboard-light-canvas p-8 shadow-raised">
                  {back ? <View className="-mb-2">{back}</View> : null}
                  {heading}
                  <View className="gap-5">{children}</View>
                </View>
              </ScrollView>
            </View>
          ) : (
            <ScrollView
              className="flex-1"
              automaticallyAdjustKeyboardInsets
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="w-full max-w-[480px] grow gap-6 self-center px-5 pb-safe pt-safe"
            >
              <View className="mt-2 h-11 flex-row items-center justify-between">
                {back ?? <View />}
                <Logo size="sm" tone="light" />
              </View>
              {heading}
              <View className="gap-5">{children}</View>
            </ScrollView>
          )}
        </KeyboardAvoidingView>
      </Reveal>
    </View>
  );
}
