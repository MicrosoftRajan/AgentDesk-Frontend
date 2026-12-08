import { Badge } from "@/shared/components/ui";

/** Plan 33: a small "Sample data" tag for Overview cards. Renders nothing unless demo mode is on. */
export function DemoBadge() {
  // Literal guard (not an imported flag) so production builds drop this text entirely.
  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1")) return null;
  return <Badge label="Sample data" tone="info" />;
}
