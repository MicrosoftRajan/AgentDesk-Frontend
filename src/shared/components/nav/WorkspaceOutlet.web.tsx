import { Slot } from "expo-router";

import type { WorkspaceOutletProps } from "./types";

/** Website: the current page only, as before plan 68. Phones use WorkspaceOutlet.tsx. */
export function WorkspaceOutlet(_props: WorkspaceOutletProps) {
  return <Slot />;
}
