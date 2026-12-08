import type { ReactNode } from "react";
import { View } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { ThemeSelector } from "@/shared/components/shell/ThemeSelector";
import { Logo, Text } from "@/shared/components/ui";

import { formatLongDate } from "../../../patients/lib/clinic-time";
import { StaffProfileMenu } from "./StaffProfileMenu";

export type StaffTopbarProps = {
  title: string;
  user: AuthUser;
  /** Clinic date (Asia/Kolkata), YYYY-MM-DD. */
  day: string;
  /** Phone layout: mark + title, avatar only. */
  compact: boolean;
  /** Plan 36d: the "Ask AI" button, passed in only in development demo mode. */
  assistant?: ReactNode;
  /** Plan 52: false on desktop, where the profile menu sits in the pill navbar instead. */
  showProfile?: boolean;
  /** Plan 59: tablets, which have no other logo; desktop shows it in the pill navbar. */
  showLogo?: boolean;
};

/* No notifications button: there is no notifications API yet, and unbuilt features are hidden (plan 34). */
export function StaffTopbar({ title, user, day, compact, assistant, showProfile = true, showLogo = false }: StaffTopbarProps) {
  if (compact) {
    return (
      <View className="border-b border-border bg-canvas pt-safe">
        <View className="h-13 flex-row items-center gap-2 pl-4 pr-4">
          {/* Plan 59: the wrapper is centred by the row; Logo's own self-start would pin it to the top. */}
          <View>
            <Logo variant="mark" size="sm" />
          </View>
          <Text variant="body" accessibilityRole="header" numberOfLines={1} className="flex-1 font-inter-semibold">
            {title}
          </Text>
          {assistant}
          <StaffProfileMenu user={user} />
        </View>
      </View>
    );
  }

  return (
    <View className="border-b border-border bg-canvas pt-safe">
      <View className="h-16 flex-row items-center gap-4 px-8">
        {showLogo ? (
          <View>
            <Logo variant="mark" size="md" />
          </View>
        ) : null}
        <Text variant="h4" accessibilityRole="header" numberOfLines={1} className="min-w-0 flex-1">
          {title}
        </Text>
        <Text variant="body-sm" tone="secondary" numberOfLines={1}>
          {formatLongDate(day)}
        </Text>
        <View className="flex-row items-center gap-1">
          {assistant ? <View className="pr-2">{assistant}</View> : null}
          <ThemeSelector />
          {showProfile ? (
            <View className="pl-2">
              <StaffProfileMenu user={user} />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}
