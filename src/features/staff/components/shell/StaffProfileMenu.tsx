import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ROLE_LABELS } from "@/shared/auth/roles";
import { ProfileTriggerContent, profileTriggerClass, type ProfileTriggerKind } from "@/shared/components/nav/ProfileTrigger";
import { MenuDivider, MenuItem, MenuLabel, Popover, useAnchor } from "@/shared/components/shell/Popover";
import { themeOptions } from "@/shared/components/shell/ThemeSelector";
import { Text } from "@/shared/components/ui";
import { guardedNavigate } from "@/shared/lib/leave-guard";
import { useTheme } from "@/shared/theme";

import { doctorPaths, staffPaths } from "../../paths";

/** The staff member's avatar: who is signed in, appearance, and Sign out. Plan 38f: doctors also get Profile (and, in
demo mode, Notifications), which the phone tab bar leaves out. Plan 40: admins also get Staff, for the same reason. Admins and receptionists have no profile screen, so none is linked. */
export function StaffProfileMenu({ user, trigger = "avatar" }: { user: AuthUser; trigger?: ProfileTriggerKind }) {
  const { signOut } = useAuth();
  const theme = useTheme();
  const { ref: anchorRef, rect: anchorRect, measure: measureAnchor } = useAnchor();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const close = () => setOpen(false);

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
        <ProfileTriggerContent user={user} kind={trigger} light={theme.resolved !== "dark"} />
      </Pressable>
      <Popover visible={open} onClose={close} anchor={anchorRect} label="Profile menu" width={264}>
        <View className="gap-0.5 px-4 pb-2 pt-1.5">
          <Text variant="label" numberOfLines={1}>
            {user.fullName}
          </Text>
          <Text variant="caption" numberOfLines={1}>
            {ROLE_LABELS[user.role]} · {user.email}
          </Text>
        </View>
        <MenuDivider />
        {user.role === "doctor" ? (
          <>
            <MenuItem label="Profile and settings" icon="user" onPress={() => { close(); guardedNavigate(() => router.push(doctorPaths.profile)); }} />
            {/* Literal guard so production builds drop the demo-only link. */}
            {__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1" ? (
              <MenuItem label="Notifications (sample)" icon="bell" onPress={() => { close(); guardedNavigate(() => router.push(doctorPaths.notifications)); }} />
            ) : null}
            <MenuDivider />
          </>
        ) : null}
        {user.role === "admin" ? (
          <>
            {/* Plan 40: Staff isn't a phone tab, so the menu is how phones reach it. */}
            <MenuItem label="Staff" icon="team" onPress={() => { close(); router.push(staffPaths.team); }} />
            <MenuDivider />
          </>
        ) : null}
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
          label={leaving ? "Signing out…" : "Sign out"}
          icon="logout"
          danger
          onPress={() => {
            if (leaving) return;
            close();
            // Plan 48c: an unsaved prescription or notes draft asks before signing out (it would be lost).
            guardedNavigate(() => {
              setLeaving(true);
              void signOut().finally(() => router.replace("/sign-in"));
            });
          }}
        />
      </Popover>
    </>
  );
}
