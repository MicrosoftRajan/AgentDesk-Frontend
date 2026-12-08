import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";

import { EmptyState, Text } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";

import { SampleDataBanner } from "../SampleDataBanner";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-10-29" or an ISO timestamp → "29 Oct 2026" (the date part as written, no time-zone shift). */
export function formatFixtureDate(value: string): string {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y}`;
}

/** Shared frame for the four demo screens: heading, sample banner, then items or an empty state. */
export function DemoListScreen({
  title,
  icon,
  emptyTitle,
  strongBanner,
  count,
  children,
}: {
  title: string;
  icon: IconName;
  emptyTitle: string;
  strongBanner?: boolean;
  count: number;
  children: ReactNode;
}) {
  return (
    <ScrollView className="flex-1" contentContainerClassName="mx-auto w-full max-w-[760px] gap-6 px-5 py-8">
      <Text variant="h3" accessibilityRole="header">
        {title}
      </Text>
      <SampleDataBanner strong={strongBanner} />
      {count === 0 ? (
        <View className="rounded-xl border border-border native:corner-squircle">
          <EmptyState icon={icon} title={emptyTitle} />
        </View>
      ) : (
        <View className="gap-3">{children}</View>
      )}
    </ScrollView>
  );
}
