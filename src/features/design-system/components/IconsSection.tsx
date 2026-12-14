import { View, type LayoutChangeEvent } from "react-native";

import { Card, Icon, Text, type TextTone } from "@/shared/components/ui";
import { iconNames } from "@/shared/icons/paths";

import { Group, Section } from "./Section";

const tones: TextTone[] = ["default", "secondary", "accent", "success", "warning", "danger", "info"];

export function IconsSection({ onLayout }: { onLayout?: (e: LayoutChangeEvent) => void }) {
  return (
    <Section
      title="Icons"
      description={`${iconNames.length} icons: full-colour art (plan 67) or a MaterialCommunityIcons glyph. Status tones and filled accents always use the glyph. Hidden from screen readers unless given an accessibilityLabel.`}
      onLayout={onLayout}
    >
      <Card padding="sm">
        <View className="flex-row flex-wrap">
          {iconNames.map((name) => (
            <View key={name} className="w-1/3 items-center gap-2 py-3">
              <Icon name={name} size="lg" />
              <Text variant="caption" numberOfLines={1} className="px-1">
                {name}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Group title="Sizes · sm 16 · md 20 · lg 24">
        <View className="flex-row items-end gap-6">
          {(["sm", "md", "lg"] as const).map((size) => (
            <View key={size} className="items-center gap-2">
              <Icon name="calendar" size={size} tone="accent" />
              <Text variant="caption">{size}</Text>
            </View>
          ))}
        </View>
      </Group>

      <Group title="Tones">
        <View className="flex-row flex-wrap gap-5">
          {tones.map((tone) => (
            <View key={tone} className="items-center gap-2">
              <Icon name="bell" tone={tone} />
              <Text variant="caption">{tone}</Text>
            </View>
          ))}
          <View className="items-center gap-2 rounded-md bg-accent px-2 pt-1 native:corner-squircle">
            <Icon name="bell" tone="onAccent" />
            <Text variant="caption" tone="onAccent">
              onAccent
            </Text>
          </View>
        </View>
      </Group>
    </Section>
  );
}
