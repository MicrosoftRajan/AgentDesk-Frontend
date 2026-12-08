import { Stack } from "expo-router";
import { ActivityIndicator } from "react-native";

import { useRoleGuard } from "@/shared/auth/guard";
import { STAFF_ROLES } from "@/shared/auth/roles";
import { Screen } from "@/shared/components/ui";

/* The shared Staff Workspace for admin, receptionist and doctor. Patients and signed-out users
never get past this layout; each dashboard inside then allows only its own role. */
export default function StaffLayout() {
  const user = useRoleGuard(STAFF_ROLES);

  if (!user) {
    return (
      <Screen className="items-center justify-center">
        <ActivityIndicator />
      </Screen>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
