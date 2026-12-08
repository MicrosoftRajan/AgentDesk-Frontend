import { router } from "expo-router";
import { View } from "react-native";

import { Button, Icon, Text } from "@/shared/components/ui";

import type { RemoteError } from "@/shared/hooks/useRemoteData";

const copy: Record<RemoteError["kind"], { title: string; icon: "wifi-off" | "alert" | "user" | "lock" }> = {
  offline: { title: "Can't reach AgentDesk", icon: "wifi-off" },
  server: { title: "Couldn't load this", icon: "alert" },
  needsProfile: { title: "Finish your patient profile", icon: "user" },
  signedOut: { title: "Session ended", icon: "lock" },
};

/** Inline error for one dashboard section, with the action that fixes it. */
export function SectionError({ error, onRetry }: { error: RemoteError; onRetry: () => void }) {
  const c = copy[error.kind];
  const body =
    error.kind === "needsProfile"
      ? "Add a few details (phone, date of birth) so the clinic can book and show your visits. It takes a minute."
      : error.message;

  return (
    <View
      accessibilityRole="alert"
      className="flex-row items-start gap-3 rounded-lg border border-border bg-surface p-4 native:corner-squircle"
    >
      <View className="size-9 items-center justify-center rounded-full bg-surface-secondary">
        <Icon name={c.icon} tone="secondary" />
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="label">{c.title}</Text>
        <Text variant="body-sm" tone="secondary">
          {body}
        </Text>
        <View className="flex-row pt-2">
          {error.kind === "signedOut" ? (
            <Button title="Sign in" size="sm" variant="secondary" onPress={() => router.replace("/sign-in")} />
          ) : error.kind === "needsProfile" ? (
            <Button title="Set up profile" size="sm" onPress={() => router.push("/patient/setup")} />
          ) : (
            <Button title="Try again" size="sm" variant="secondary" onPress={onRetry} />
          )}
        </View>
      </View>
    </View>
  );
}
