import { useEffect } from "react";
import { ActivityIndicator } from "react-native";
import { router } from "expo-router";

import { useAuth } from "@/shared/auth/AuthProvider";
import { workspacePath } from "@/shared/auth/workspace";
import { Screen } from "@/shared/components/ui";

export default function HomeRoute() {
  const { status, user } = useAuth();

  useEffect(() => {
    if (status === "signedOut") router.replace("/sign-in");
    else if (status === "signedIn" && user) router.replace(workspacePath(user.role));
  }, [status, user]);

  return (
    <Screen className="items-center justify-center">
      <ActivityIndicator />
    </Screen>
  );
}
