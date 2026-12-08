import { useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";

import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  Modal,
  NavBar,
  Skeleton,
  SkeletonBadge,
  SkeletonButton,
  SkeletonCard,
  SkeletonGroup,
  SkeletonListItem,
  SkeletonText,
  Tabs,
  Text,
  useToast,
} from "@/shared/components/ui";

import { Section } from "./Section";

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

const views = [
  { label: "First", value: "first" },
  { label: "Second", value: "second" },
  { label: "Third", value: "third" },
] as const;

export function FeedbackSection({ onLayout }: { onLayout?: (e: LayoutChangeEvent) => void }) {
  const [view, setView] = useState<(typeof views)[number]["value"]>("first");
  const [modal, setModal] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [picked, setPicked] = useState(0);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  return (
    <Section
      title="Navigation, overlays, feedback"
      description="Tabs, NavBar, Modal, BottomSheet, Toast, Skeleton, EmptyState. Entrances use motion tokens and skip animation when Reduce Motion is on."
      onLayout={onLayout}
    >
      <Block name="Tabs" use="Segmented control for 2–5 views of the same content. Height 36.">
        <Tabs accessibilityLabel="Demo views" value={view} options={views} onChange={setView} />
        <Tabs accessibilityLabel="Demo views, hugging" value={view} options={views} onChange={setView} fill={false} />
      </Block>

      <Block name="NavBar" use="Top bar for screens without a native stack header. 52 tall, hairline below.">
        <View className="overflow-hidden rounded-md border border-border native:corner-squircle">
          <NavBar
            safeTop={false}
            title="Screen title"
            onBack={() => toast({ message: "Back pressed" })}
            actions={
              <IconButton
                accessibilityLabel="More"
                variant="ghost"
                icon={<Icon name="more" tone="accent" />}
                onPress={() => toast({ message: "More pressed" })}
              />
            }
          />
        </View>
      </Block>

      <Block name="Modal" use="Centered dialog for short confirmations. Radius 20, fades and scales in.">
        <Button title="Open modal" variant="secondary" onPress={() => setModal(true)} />
        <Modal
          visible={modal}
          onClose={() => setModal(false)}
          title="Dialog title"
          description="A short sentence explaining what will happen and whether it can be undone."
          actions={
            <>
              <Button title="Cancel" variant="text" size="md" onPress={() => setModal(false)} />
              <Button title="Confirm" size="md" onPress={() => setModal(false)} />
            </>
          }
        />
      </Block>

      <Block name="BottomSheet" use="For picking and composing. Slides up; radius 24 on top; max width 560.">
        <Button title="Open sheet" variant="secondary" onPress={() => setSheet(true)} />
        <BottomSheet
          visible={sheet}
          onClose={() => setSheet(false)}
          title="Sheet title"
          footer={<Button title="Done" onPress={() => setSheet(false)} />}
        >
          <Text variant="body-sm" tone="secondary">
            Sheets hold lists of choices. These chips are placeholders.
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {["Choice A", "Choice B", "Choice C", "Choice D"].map((label, i) => (
              <Chip key={label} label={label} selected={picked === i} onPress={() => setPicked(i)} />
            ))}
          </View>
        </BottomSheet>
      </Block>

      <Block name="Toast" use="Brief confirmation after an action, bottom of the screen. Announced to screen readers.">
        <View className="flex-row flex-wrap gap-3">
          <Button title="Neutral" size="sm" variant="secondary" onPress={() => toast({ message: "Something happened" })} />
          <Button
            title="Success"
            size="sm"
            variant="secondary"
            onPress={() => toast({ message: "Saved", tone: "success" })}
          />
          <Button
            title="Danger"
            size="sm"
            variant="secondary"
            onPress={() => toast({ message: "Could not save", tone: "danger" })}
          />
        </View>
      </Block>

      <Block
        name="Skeleton"
        use="Placeholder shaped like the content, on first load only. Soft shimmer; still under Reduce Motion."
      >
        {loading ? (
          <SkeletonGroup label="Loading example" className="gap-4">
            <View className="flex-row gap-3">
              <Skeleton className="size-10 rounded-full" />
              <SkeletonText lines={3} className="flex-1" />
            </View>
            <SkeletonCard padding="none">
              <SkeletonListItem trailing="badge" />
              <SkeletonListItem trailing="badge" divider />
            </SkeletonCard>
            <View className="flex-row gap-3">
              <SkeletonButton size="sm" />
              <SkeletonBadge />
            </View>
          </SkeletonGroup>
        ) : (
          <Text variant="body-sm" tone="secondary">
            Content replaces the skeleton once it arrives.
          </Text>
        )}
        <Button
          title={loading ? "Finish loading" : "Show skeleton"}
          size="sm"
          variant="outline"
          className="self-start"
          onPress={() => setLoading((l) => !l)}
        />
      </Block>

      <Block name="EmptyState" use="A loaded list with nothing in it. Explains why and offers the next step.">
        <View className="rounded-md bg-canvas-subtle native:corner-squircle">
          <EmptyState
            title="Nothing here yet"
            description="When items exist they will appear in this list."
            action={<Button title="Primary action" size="md" onPress={() => toast({ message: "Action pressed" })} />}
          />
        </View>
      </Block>
    </Section>
  );
}
