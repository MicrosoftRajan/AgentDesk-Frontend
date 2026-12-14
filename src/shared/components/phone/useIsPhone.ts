import { Platform } from "react-native";

import { useNavChrome } from "@/features/patients/lib/useNavChrome";

/** Plan 69: true on a native phone (bottom tabs). Native tablets and the website keep the v1.0 screens. */
export function useIsPhone(): boolean {
  const chrome = useNavChrome();
  return Platform.OS !== "web" && chrome === "bottom";
}
