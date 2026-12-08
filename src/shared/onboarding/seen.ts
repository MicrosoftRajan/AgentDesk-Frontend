import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Whether this device has finished onboarding. Non-personal: it stores only "1".
 * AGENTS.md allows this flag on the device next to the theme preference (prompt 42).
 */
export const ONBOARDED_STORAGE_KEY = "agentdesk.onboarded";

export async function getOnboarded(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ONBOARDED_STORAGE_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function markOnboarded(): Promise<void> {
  await AsyncStorage.setItem(ONBOARDED_STORAGE_KEY, "1").catch(() => undefined);
}
