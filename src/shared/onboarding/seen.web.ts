/**
 * Web copy of seen.ts: the same non-personal "1" flag, in localStorage.
 * Server rendering has no localStorage, so it reads as "not onboarded" there.
 */
export const ONBOARDED_STORAGE_KEY = "agentdesk.onboarded";

export async function getOnboarded(): Promise<boolean> {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(ONBOARDED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export async function markOnboarded(): Promise<void> {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(ONBOARDED_STORAGE_KEY, "1");
  } catch {
    // Private mode or storage disabled: onboarding simply shows again next time.
  }
}
