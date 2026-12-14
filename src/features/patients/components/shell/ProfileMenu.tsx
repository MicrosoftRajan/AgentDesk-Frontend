import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ProfileTriggerContent, profileTriggerClass, type ProfileTriggerKind } from "@/shared/components/nav/ProfileTrigger";
import { Text } from "@/shared/components/ui";
import { useTheme } from "@/shared/theme";

import { MenuDivider, MenuItem, MenuLabel, Popover, useAnchor } from "@/shared/components/shell/Popover";
import { themeOptions } from "@/shared/components/shell/ThemeSelector";

/** The patient's avatar; opens Profile, Settings, appearance, and Sign out. */
export function ProfileMenu({ user, size = "sm", trigger = "avatar" }: { user: AuthUser; size?: "sm" | "md"; trigger?: ProfileTriggerKind }) {
  const { signOut } = useAuth();
  const theme = useTheme();
  const { ref: anchorRef, rect: anchorRect, measure: measureAnchor } = useAnchor();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const go = (href: "/patient/profile" | "/patient/settings") => {
    close();
    router.push(href);
  };

  return (
    <>
      <Pressable
        ref={anchorRef}
        accessibilityRole="button"
        accessibilityLabel="Profile menu"
        accessibilityState={{ expanded: open }}
        onPress={() => measureAnchor(() => setOpen(true))}
        hitSlop={4}
        className={profileTriggerClass(trigger, theme.resolved !== "dark")}
      >
        <ProfileTriggerContent user={user} kind={trigger} light={theme.resolved !== "dark"} size={size} />
      </Pressable>
      <Popover visible={open} onClose={close} anchor={anchorRect} label="Profile menu" width={264}>
        <View className="gap-0.5 px-4 pb-2 pt-1.5">
          <Text variant="label" numberOfLines={1}>
            {user.fullName}
          </Text>
          <Text variant="caption" numberOfLines={1}>
            {user.email}
          </Text>
        </View>
        <MenuDivider />
        <MenuItem label="Profile" icon="user" onPress={() => go("/patient/profile")} />
        <MenuItem label="Settings" icon="settings" onPress={() => go("/patient/settings")} />
        <MenuDivider />
        <MenuLabel>Appearance</MenuLabel>
        {themeOptions.map((option) => (
          <MenuItem
            key={option.value}
            label={option.label}
            icon={option.icon}
            selected={theme.preference === option.value}
            onPress={() => theme.setPreference(option.value)}
          />
        ))}
        <MenuDivider />
        <MenuItem
          label="Sign out"
          icon="logout"
          danger
          onPress={() => {
            close();
            void signOut().finally(() => router.replace("/sign-in"));
          }}
        />
      </Popover>
    </>
  );
}
