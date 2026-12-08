import { Slot } from "expo-router";
import { ActivityIndicator } from "react-native";

import { PatientShell } from "@/features/patients/components/shell/PatientShell";
import { useRoleGuard } from "@/shared/auth/guard";
import { Screen } from "@/shared/components/ui";

const PATIENT_ONLY = ["patient"] as const;

/* The Patient Workspace. Only signed-in patients get past this layout; everyone else is sent to
sign in or to their own workspace. The server still checks the token and role on every request. */
export default function PatientLayout() {
  const user = useRoleGuard(PATIENT_ONLY);

  if (!user) {
    return (
      <Screen className="items-center justify-center">
        <ActivityIndicator />
      </Screen>
    );
  }

  return (
    <PatientShell user={user}>
      <Slot />
    </PatientShell>
  );
}
