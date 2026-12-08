import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { router } from "expo-router";

import { useAuth } from "@/shared/auth/AuthProvider";
import { useRoleGuard } from "@/shared/auth/guard";
import { ROLE_LABELS, type UserRole } from "@/shared/auth/roles";

/* Staff roles only: patients have their own workspace under app/patient (plan 27). */
type StaffRole = Exclude<UserRole, "patient">;
import { Avatar, Button, Screen, Text } from "@/shared/components/ui";

/* One dashboard per staff role, in the shared Staff Workspace. These are placeholders until each workspace's features are built; they
show no clinic data, which always comes from the server. */
const dashboards = {
  admin: {
    area: "Staff Workspace",
    title: "Admin Dashboard",
    detail: "Manage doctors, clinic hours and staff accounts.",
  },
  receptionist: {
    area: "Staff Workspace",
    title: "Receptionist Dashboard",
    detail: "Run the clinic desk: commands, approval cards and walk-ins.",
  },
  doctor: {
    area: "Staff Workspace",
    title: "Doctor Dashboard",
    detail: "Your day at the clinic and your patients' notes.",
  },
} as const satisfies Record<StaffRole, { area: string; title: string; detail: string }>;

/* Stable one-role lists, so the guard's effect does not re-run on every render. */
const ALLOWED = {
  admin: ["admin"],
  receptionist: ["receptionist"],
  doctor: ["doctor"],
} as const satisfies Record<StaffRole, readonly UserRole[]>;

/* Renders the dashboard for `role`, and only for a signed-in user with exactly that role. */
export function WorkspaceScreen({ role }: { role: StaffRole }) {
  const user = useRoleGuard(ALLOWED[role]);
  const { signOut } = useAuth();
  const [leaving, setLeaving] = useState(false);
  const dashboard = dashboards[role];

  if (!user) {
    return (
      <Screen className="items-center justify-center">
        <ActivityIndicator />
      </Screen>
    );
  }

  return (
    <Screen scroll contentClassName="mx-auto w-full max-w-[480px] gap-6 py-8">
      <View className="gap-2">
        <Text variant="body-sm" tone="secondary">{dashboard.area}</Text>
        <Text accessibilityRole="header" variant="h3">
          {dashboard.title}
        </Text>
        <Text variant="body-sm" tone="secondary">{dashboard.detail}</Text>
      </View>
      <View className="flex-row items-center gap-4">
        <Avatar name={user.fullName} src={user.avatarUrl ?? undefined} seed={user.id} size="lg" />
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="h4">{user.fullName}</Text>
          <Text variant="body-sm" tone="secondary">{ROLE_LABELS[user.role]}</Text>
          <Text variant="body">{user.email}</Text>
        </View>
      </View>
      <Button
        title="Sign out"
        variant="secondary"
        size="lg"
        loading={leaving}
        onPress={() => {
          setLeaving(true);
          signOut().finally(() => router.replace("/sign-in"));
        }}
      />
    </Screen>
  );
}
