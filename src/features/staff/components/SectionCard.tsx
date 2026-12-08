import { router } from "expo-router";
import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";

import { Button, Card, EmptyState, Icon, SkeletonText, Text } from "@/shared/components/ui";
import type { RemoteError } from "@/shared/hooks/useRemoteData";
import type { IconName } from "@/shared/icons/paths";

import type { Section } from "../hooks/useSections";

/** A titled dashboard panel. */
export function SectionCard({
  title,
  subtitle,
  refreshing,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Optional control at the right of the header (plan 38f), e.g. "View all". */
  action?: ReactNode;
  /** A background refresh is running; the content on screen is still valid. */
  refreshing?: boolean;
  children: ReactNode;
}) {
  return (
    <Card tone="outline" padding="none" className="min-w-0">
      <View className="flex-row items-center gap-2 border-b border-border px-5 py-4">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="label" accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {refreshing ? <ActivityIndicator size="small" accessibilityLabel="Refreshing" /> : null}
        {action}
      </View>
      {children}
    </Card>
  );
}

const errorCopy: Record<RemoteError["kind"], { title: string; icon: IconName }> = {
  offline: { title: "Can't reach AgentDesk", icon: "wifi-off" },
  server: { title: "Couldn't load this", icon: "alert" },
  needsProfile: { title: "Couldn't load this", icon: "alert" },
  signedOut: { title: "Session ended", icon: "lock" },
};

/** Inline error for one section. A 403 (wrong role) is shown as the server's message; nothing is retried automatically. */
export function SectionError({ error, onRetry }: { error: RemoteError; onRetry: () => void }) {
  const copy = errorCopy[error.kind];
  return (
    <View accessibilityRole="alert" className="flex-row items-start gap-3 p-5">
      <View className="size-9 items-center justify-center rounded-full bg-surface-secondary">
        <Icon name={copy.icon} tone="secondary" />
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="label">{copy.title}</Text>
        <Text variant="body-sm" tone="secondary">
          {error.message}
        </Text>
        <View className="flex-row pt-2">
          {error.kind === "signedOut" ? (
            <Button title="Sign in" size="sm" variant="secondary" onPress={() => router.replace("/sign-in")} />
          ) : (
            <Button title="Try again" size="sm" variant="secondary" onPress={onRetry} />
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * Loading → skeleton, error → SectionError with Retry, empty → EmptyState, otherwise the content.
 * The skeleton shows only on a first load (`status === "loading"`); a background refresh keeps the
 * content and shows the header spinner instead (plan 60).
 */
export function SectionBody<T>({
  section,
  isEmpty,
  empty,
  skeletonLines = 4,
  skeleton,
  children,
}: {
  section: Section<T>;
  isEmpty?: (data: T) => boolean;
  empty?: { title: string; description?: string; icon?: IconName };
  skeletonLines?: number;
  /** A skeleton shaped like this section's content. Without one, `skeletonLines` text lines. */
  skeleton?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (section.status === "loading") return skeleton ?? <SkeletonText lines={skeletonLines} className="p-5" />;
  if (section.status === "error") return <SectionError error={section.error} onRetry={section.reload} />;
  if (empty && isEmpty?.(section.data)) {
    return <EmptyState icon={empty.icon} title={empty.title} description={empty.description} className="py-8" />;
  }
  return <>{children(section.data)}</>;
}
