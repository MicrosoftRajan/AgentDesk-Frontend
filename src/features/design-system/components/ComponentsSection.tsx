import { useEffect, useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";

import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  CountBadge,
  DEFAULT_AVATAR_COUNT,
  DefaultAvatar,
  Icon,
  IconButton,
  PressableCard,
  Text,
} from "@/shared/components/ui";

import { Section } from "./Section";

function randomAvatarUrl() {
  const seed = Math.random().toString(36).slice(2);
  return `https://api.dicebear.com/9.x/adventurer/png?seed=${seed}`;
}

function ChangingAvatar({ name, size }: { name: string; size?: "sm" | "md" | "lg" }) {
  const [src, setSrc] = useState<string | undefined>();

  useEffect(() => {
    // Plan 77: the first random photo comes right after mount (never in the server render), from a timer callback.
    const first = setTimeout(() => setSrc(randomAvatarUrl()), 0);
    const timer = setInterval(() => setSrc(randomAvatarUrl()), 4000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  return <Avatar name={name} size={size} src={src} />;
}

function Block({ name, use, children }: { name: string; use: string; children: ReactNode }) {
  return (
    <Card className="gap-4">
      <View className="gap-1">
        <Text variant="h4">{name}</Text>
        <Text variant="caption">{use}</Text>
      </View>
      {children}
    </Card>
  );
}


export function ComponentsSection({ onLayout }: { onLayout?: (e: LayoutChangeEvent) => void }) {
  const [chip, setChip] = useState(0);
  const [pressCount, setPressCount] = useState(0);

  return (
    <Section
      title="Components"
      description="Import from @/shared/components/ui. Callers may adjust layout with className, never colors."
      onLayout={onLayout}
    >
      <Block name="Button" use="One primary action per screen. Pill shape; hover and focus ring on web, pressed color on touch; spinner replaces the label while loading.">
        <View className="gap-3">
          <Button title="Primary" />
          <Button title="Secondary" variant="secondary" />
          <Button title="Outline" variant="outline" />
          <Button title="Text" variant="text" />
          <Button title="Destructive" variant="destructive" />
          <Button title="With icon" icon={<Icon name="calendar" tone="onAccent" />} />
          <Button title="Secondary with icon" variant="secondary" icon={<Icon name="mic" />} />
        </View>
        <View className="flex-row flex-wrap items-center gap-3">
          <Button title="Small · 36" size="sm" />
          <Button title="Medium · 44" size="md" />
          <Button title="Large · 48" size="lg" />
        </View>
        <View className="flex-row gap-3">
          <Button title="Loading" loading className="flex-1" />
          <Button title="Disabled" disabled className="flex-1" />
        </View>
      </Block>

      <Block name="IconButton" use="Round icon-only control (back, share). Always needs an accessibilityLabel.">
        <View className="flex-row flex-wrap items-center gap-3">
          <IconButton accessibilityLabel="Back" size="sm" icon={<Icon name="chevron-left" size="sm" />} />
          <IconButton accessibilityLabel="Back" icon={<Icon name="chevron-left" />} />
          <IconButton accessibilityLabel="Back" size="lg" icon={<Icon name="chevron-left" size="lg" />} />
          <IconButton accessibilityLabel="Open" variant="soft" icon={<Icon name="arrow-up-right" tone="accent" />} />
          <IconButton accessibilityLabel="More" variant="ghost" icon={<Icon name="more" />} />
          <IconButton accessibilityLabel="Share" disabled icon={<Icon name="share" />} />
        </View>
        <View className="flex-row gap-3 self-start rounded-full bg-accent p-2">
          <IconButton accessibilityLabel="Back" variant="onAccent" icon={<Icon name="chevron-left" tone="onAccent" />} />
          <IconButton accessibilityLabel="Refresh" variant="onAccent" icon={<Icon name="refresh" tone="onAccent" />} />
        </View>
      </Block>

      <Block name="Chip" use="Selectable pill for time slots, dates, and filters. Announces its selected state.">
        <View className="flex-row flex-wrap gap-2">
          {["Option one", "Option two", "Option three"].map((label, i) => (
            <Chip key={label} label={label} selected={chip === i} onPress={() => setChip(i)} />
          ))}
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Chip label="Small" size="sm" />
          <Chip label="Small selected" size="sm" selected />
          <Chip label="Disabled" disabled />
        </View>
      </Block>

      <Block name="Badge and CountBadge" use="Badge labels a status; CountBadge pins a number to an icon or tile.">
        <View className="flex-row flex-wrap gap-2">
          <Badge label="Neutral" />
          <Badge label="Primary" tone="accent" />
          <Badge label="Success" tone="success" />
          <Badge label="Warning" tone="warning" />
          <Badge label="Danger" tone="danger" />
          <Badge label="Info" tone="info" />
        </View>
        <View className="flex-row items-center gap-3">
          <CountBadge count={1} accessibilityLabel="items" />
          <CountBadge count={12} accessibilityLabel="items" />
          <CountBadge count={120} accessibilityLabel="items" />
        </View>
      </Block>

      <Block name="Avatar" use="Profile photo. The large photo picks a new random image every few seconds. With a seed (the user ID) and no photo, the user gets one of the built-in pictures, always the same one. Without a seed, initials show when there is no image, or the image fails to load.">
        <View className="flex-row flex-wrap items-center gap-3">
          <ChangingAvatar name="Asha Singh" size="lg" />
          <Avatar name="Asha Singh" />
          <Avatar name="Clinic Desk" size="sm" />
          <Avatar name="No Photo" src="https://example.invalid/missing.jpg" />
          <Avatar name="Broken photo, with seed" src="https://example.invalid/missing.jpg" seed="demo-seed" />
        </View>
      </Block>

      <Block name="Default avatars" use="The 8 built-in pictures. A user without a photo gets one, picked from their user ID.">
        <View className="flex-row flex-wrap items-center gap-3">
          {Array.from({ length: DEFAULT_AVATAR_COUNT }, (_, i) => (
            <DefaultAvatar key={i} index={i} size={56} />
          ))}
        </View>
      </Block>

      <Block name="Card" use="A distinct, self-contained object. Standard radius lg (16); feature cards xl or 2xl. Takes children; tone sets the surface.">
        <View className="flex-row gap-3">
          <Card tone="surface" className="min-h-20 flex-1">
            <Text variant="label">surface</Text>
          </Card>
          <Card tone="outline" className="min-h-20 flex-1">
            <Text variant="label">outline</Text>
          </Card>
        </View>
        <View className="flex-row gap-3">
          <Card tone="secondary" className="min-h-20 flex-1">
            <Text variant="label">secondary</Text>
          </Card>
          <Card tone="accent-soft" className="min-h-20 flex-1">
            <Text variant="label" tone="accent">accent-soft</Text>
          </Card>
        </View>
        <Card tone="secondary" radius="2xl" padding="lg">
          <Text variant="label">Feature card · radius 2xl (24)</Text>
        </Card>
        <PressableCard
          tone="accent"
          padding="lg"
          onPress={() => setPressCount((n) => n + 1)}
          accessibilityLabel="Pressable card"
          className="gap-1"
        >
          <Text variant="h4" tone="onAccent">PressableCard</Text>
          <Text variant="caption" tone="onAccent">
            Tap me · pressed {pressCount} {pressCount === 1 ? "time" : "times"}
          </Text>
        </PressableCard>
      </Block>

      <Block name="Screen" use="Page container: background, safe area, px-5 edges, optional scroll. This page uses it.">
        <Text variant="body-sm" tone="secondary">{"<Screen scroll> … </Screen>"}</Text>
      </Block>
    </Section>
  );
}
