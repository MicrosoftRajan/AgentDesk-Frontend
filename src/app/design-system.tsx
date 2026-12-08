import { Redirect } from "expo-router";
import { useRef, useState } from "react";
import {
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from "react-native";

import { BrandSection } from "@/features/design-system/components/BrandSection";
import { ColorsSection } from "@/features/design-system/components/ColorsSection";
import { ComponentsSection } from "@/features/design-system/components/ComponentsSection";
import { FeedbackSection } from "@/features/design-system/components/FeedbackSection";
import { FormsSection } from "@/features/design-system/components/FormsSection";
import { RadiusSection, ShadowsSection, SpacingSection } from "@/features/design-system/components/LayoutSections";
import { MotionSection } from "@/features/design-system/components/MotionSection";
import { TypographySection } from "@/features/design-system/components/TypographySection";
import { IconsSection } from "@/features/design-system/components/IconsSection";
import { Card, Chip, Logo, MotionWatermark, Tabs, Text } from "@/shared/components/ui";
import { useTheme, type ThemePreference } from "@/shared/theme";

const sections = [
  { key: "brand", label: "Brand", Component: BrandSection },
  { key: "colors", label: "Colors", Component: ColorsSection },
  { key: "type", label: "Type", Component: TypographySection },
  { key: "icons", label: "Icons", Component: IconsSection },
  { key: "spacing", label: "Spacing", Component: SpacingSection },
  { key: "radius", label: "Radius", Component: RadiusSection },
  { key: "shadows", label: "Shadows", Component: ShadowsSection },
  { key: "motion", label: "Motion", Component: MotionSection },
  { key: "components", label: "Components", Component: ComponentsSection },
  { key: "forms", label: "Forms", Component: FormsSection },
  { key: "feedback", label: "Overlays", Component: FeedbackSection },
] as const;

const themeOptions: { label: string; value: ThemePreference }[] = [
  { label: "System", value: "system" },
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
];

type SectionKey = (typeof sections)[number]["key"];

const JUMP_OFFSET = 8;

export default function DesignSystemPage() {
  const scroll = useRef<ScrollViewInstance>(null);
  const offsets = useRef<Partial<Record<SectionKey, number>>>({});
  const [active, setActive] = useState<SectionKey>("brand");
  const theme = useTheme();

  if (!__DEV__) return <Redirect href="/" />;

  const jump = (key: SectionKey) => {
    setActive(key);
    scroll.current?.scrollTo({ y: Math.max((offsets.current[key] ?? 0) - JUMP_OFFSET, 0), animated: true });
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y + 80;
    let current: SectionKey = "brand";
    for (const s of sections) {
      if ((offsets.current[s.key] ?? Infinity) <= y) current = s.key;
    }
    if (current !== active) setActive(current);
  };

  return (
    <View className="flex-1 bg-canvas pt-safe">
      <View className="border-b border-border bg-canvas">
        <View className="flex-row items-center gap-3 px-5 pt-3">
          <Text variant="label" tone="secondary">
            Theme
          </Text>
          <Tabs
            accessibilityLabel="Theme"
            value={theme.preference}
            options={themeOptions}
            onChange={theme.setPreference}
            className="flex-1"
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-5 py-3">
          {sections.map((s) => (
            <Chip key={s.key} label={s.label} size="sm" selected={active === s.key} onPress={() => jump(s.key)} />
          ))}
        </ScrollView>
      </View>

      <ScrollView
        ref={scroll}
        onScroll={onScroll}
        scrollEventThrottle={32}
        className="flex-1"
        contentContainerClassName="px-5 pb-safe-offset-12 pt-4"
      >
        <Card tone="accent" radius="2xl" padding="lg" className="min-h-56 justify-end gap-2">
          <MotionWatermark />
          <Logo tone="onAccent" size="sm" className="mb-auto" />
          <Text variant="h1" tone="onAccent">
            Design System
          </Text>
          <Text variant="body-sm" tone="onAccent">
            {`v1.0 · Tokens and shared components for every screen. Values live in packages/design-tokens/tokens.json. Showing the ${theme.resolved} theme.`}
          </Text>
        </Card>

        {sections.map(({ key, Component }) => (
          <Component
            key={key}
            onLayout={(e) => {
              offsets.current[key] = e.nativeEvent.layout.y;
            }}
          />
        ))}
      </ScrollView>
    </View>
  );
}
