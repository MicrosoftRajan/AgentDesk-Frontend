import { router } from "expo-router";
import { useState } from "react";
import { TextInput, View } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { Icon, IconButton, Logo, Text } from "@/shared/components/ui";
import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";

import { NotificationButton } from "./NotificationButton";
import { ProfileMenu } from "./ProfileMenu";
import { ThemeSelector } from "@/shared/components/shell/ThemeSelector";

/** Doctor search hands the query to Find Doctors (pending screen until doctor discovery ships). */
function openDoctorSearch(q: string) {
  const trimmed = q.trim();
  router.push(trimmed ? { pathname: "/patient/doctors", params: { q: trimmed } } : "/patient/doctors");
}

function SearchField() {
  const [q, setQ] = useState("");
  const placeholder = useThemeColor("text-tertiary");
  return (
    <View className="h-10 w-full max-w-[320px] flex-row items-center gap-2 rounded-full bg-surface-secondary px-4">
      <Icon name="search" size="sm" tone="secondary" />
      <TextInput
        accessibilityLabel="Search doctors"
        placeholder="Search doctors or specialities"
        placeholderTextColor={placeholder}
        value={q}
        onChangeText={setQ}
        onSubmitEditing={() => openDoctorSearch(q)}
        returnKeyType="search"
        className="h-full flex-1 font-inter text-body-sm text-text web:outline-none"
      />
    </View>
  );
}

export type PatientDashboardHeaderProps = {
  title: string;
  user: AuthUser;
  /** Phone layout: logo + title, icon actions only. */
  compact: boolean;
  /** Plan 52: false on desktop, where the profile menu sits in the pill navbar instead. */
  showProfile?: boolean;
  /** Plan 59: tablets, which have no other logo; desktop shows it in the pill navbar. */
  showLogo?: boolean;
};

export function PatientDashboardHeader({ title, user, compact, showProfile = true, showLogo = false }: PatientDashboardHeaderProps) {
  if (compact) {
    return (
      <View className="border-b border-border bg-canvas pt-safe">
        <View className="h-13 flex-row items-center gap-2 pl-4 pr-2">
          {/* Plan 59: the wrapper is centred by the row; Logo's own self-start would pin it to the top. */}
          <View>
            <Logo variant="mark" size="sm" />
          </View>
          <Text variant="body" accessibilityRole="header" numberOfLines={1} className="flex-1 font-inter-semibold">
            {title}
          </Text>
          <IconButton
            accessibilityLabel="Search doctors"
            variant="ghost"
            icon={<Icon name="search" tone="secondary" />}
            onPress={() => openDoctorSearch("")}
          />
          <NotificationButton />
          <View className="pl-1 pr-2">
            <ProfileMenu user={user} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View className="border-b border-border bg-canvas pt-safe">
      <View className={cn("h-16 flex-row items-center gap-4 px-8")}>
        {showLogo ? (
          <View>
            <Logo variant="mark" size="md" />
          </View>
        ) : null}
        <Text variant="h4" accessibilityRole="header" numberOfLines={1} className="shrink-0">
          {title}
        </Text>
        <View className="flex-1 items-end">
          <SearchField />
        </View>
        <View className="flex-row items-center gap-1">
          <NotificationButton />
          <ThemeSelector />
          {showProfile ? (
            <View className="pl-2">
              <ProfileMenu user={user} />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}
