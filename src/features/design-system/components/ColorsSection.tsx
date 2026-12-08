import { View, type LayoutChangeEvent } from "react-native";

import { Text } from "@/shared/components/ui";
import { useResolvedColor } from "@/shared/hooks/useResolvedColor";
import { useThemeColor } from "@/shared/hooks/useThemeColor";
import type { ColorToken } from "@/shared/theme";

import { colorGroups } from "../tokens";
import { Group, Section } from "./Section";

// The CSS build shortens six-digit hex values to three digits; show the full form.
function formatHex(value: string | null) {
  if (!value) return "—";
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(value);
  const full = short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : value;
  return full.toUpperCase();
}

function Swatch({ token }: { token: ColorToken }) {
  // The fill comes from the live token (var() on web), so it follows the theme switch.
  const fill = useThemeColor(token);
  const value = useResolvedColor(token);

  return (
    <View className="w-[47%] gap-2">
      <View
        className="h-14 rounded-md border border-border native:corner-squircle"
        style={{ backgroundColor: fill }}
      />
      <View>
        <Text variant="label">{token}</Text>
        <Text variant="caption">
          {`bg-${token}`} · {formatHex(value)}
        </Text>
      </View>
    </View>
  );
}

export function ColorsSection({ onLayout }: { onLayout?: (e: LayoutChangeEvent) => void }) {
  return (
    <Section
      title="Colors"
      description="Semantic tokens from tokens.json. Themed values switch with Light, Dark, or System; hex shows the theme on screen."
      onLayout={onLayout}
    >
      {colorGroups.map((group) => (
        <Group key={group.title} title={group.title}>
          <View className="flex-row flex-wrap gap-x-4 gap-y-4">
            {group.tokens.map((token) => (
              <Swatch key={token} token={token} />
            ))}
          </View>
        </Group>
      ))}
    </Section>
  );
}
