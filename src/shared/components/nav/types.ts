import type { IconName } from "@/shared/icons/paths";
import type { ColorToken } from "@/shared/theme";

/** Plan 52: one destination in the tablet bar, the desktop navbar, or their "More" menu. The shells
build these from `features/patients/nav.ts` and `features/staff/nav.ts`; these components know no roles. */
export type NavItemModel = {
  key: string;
  label: string;
  icon: IconName;
  href: string;
  /** Count shown on the item (demo-only counts today). 0 or missing hides it. */
  badge?: number;
  /** Feature with no backend yet: shown with a "Soon" badge. */
  soon?: boolean;
};

/** Plan 68: where a workspace's screens appear, inside its shell. Only phones use these values. */
export type WorkspaceOutletProps = {
  /** The shell's background, so screens keep it while they move. */
  ground: ColorToken;
  /** The workspace home, e.g. "/patient". */
  home: string;
  /** Every nav destination's href. */
  tabs: readonly string[];
};
