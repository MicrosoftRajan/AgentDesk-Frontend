import { View } from "react-native";

import { Badge, Button, Chip, Icon, Text } from "@/shared/components/ui";

export const suggestedPrompts = [
  "Find a cardiologist",
  "Show available appointments tomorrow",
  "Help me book an appointment",
] as const;

export type AgentDeskAISectionProps = {
  onOpen: (prompt?: string) => void;
  /** Plan 70g: the live patient assistant is open (app switch and server agree). Hides "Coming soon". */
  live?: boolean;
};

/**
 * Entry point to AgentDesk AI. It opens the assistant screen and never shows replies or claims an
 * action happened. Until the live assistant is open (plan 70g) it says plainly that it's coming soon.
 */
export function AgentDeskAISection({ onOpen, live = false }: AgentDeskAISectionProps) {
  return (
    <View className="gap-5 rounded-2xl border border-border bg-surface p-6 native:corner-squircle">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-3">
          <View className="size-10 items-center justify-center rounded-full bg-accent">
            <Icon name="ai" tone="onAccent" />
          </View>
          <Text variant="label" tone="accent" className="font-inter-semibold">
            AgentDesk AI
          </Text>
        </View>
        {live ? null : <Badge label="Coming soon" tone="accent" />}
      </View>

      <View className="gap-2">
        <Text variant="h4" accessibilityRole="header">
          Meet AgentDesk AI
        </Text>
        <Text variant="body-sm" tone="secondary">
          Your personal healthcare assistant. Find doctors, explore available appointments, and manage your visits
          through conversation.
        </Text>
      </View>

      <View className="gap-2">
        <Text variant="caption">Try asking</Text>
        <View className="flex-row flex-wrap gap-2">
          {suggestedPrompts.map((prompt) => (
            <Chip key={prompt} label={prompt} size="sm" onPress={() => onOpen(prompt)} />
          ))}
        </View>
      </View>

      <Button title="Talk to AgentDesk AI" icon={<Icon name="ai" tone="onAccent" />} onPress={() => onOpen()} />
    </View>
  );
}
