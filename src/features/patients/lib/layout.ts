/* Which patient shell to draw for a window width. Pure, so it is unit-tested. */

export type ShellLayout = {
  /** Side navigation: full sidebar, icon rail, or none (bottom tabs instead). */
  nav: "sidebar" | "rail" | "tabs";
  /** Dashboard content: main + right panel, or one column. */
  columns: 1 | 2;
  /** Grid columns for Quick Access. */
  quickColumns: 2 | 3;
};

export const BREAKPOINTS = { tablet: 768, desktop: 1024, wide: 1280 } as const;

export function layoutFor(width: number): ShellLayout {
  if (width >= BREAKPOINTS.wide) return { nav: "sidebar", columns: 2, quickColumns: 3 };
  if (width >= BREAKPOINTS.desktop) return { nav: "sidebar", columns: 1, quickColumns: 3 };
  if (width >= BREAKPOINTS.tablet) return { nav: "rail", columns: 1, quickColumns: 3 };
  return { nav: "tabs", columns: 1, quickColumns: 2 };
}

/** Plan 52: which navigation chrome a shell draws. Separate from `layoutFor`, whose `nav === "tabs"`
still means "phone padding" on every screen. */
export type NavChrome = "bottom" | "floating" | "pill";

/** Native phones keep the bottom tabs; native tablets (iPad, Android tablets) get the floating bar
at any width; the web goes by width: bottom tabs, floating bar (768+), dark pill navbar (1024+). */
export function navChromeFor({ width, platform, tablet }: { width: number; platform: "web" | "native"; tablet: boolean }): NavChrome {
  if (platform === "native") return tablet ? "floating" : "bottom";
  if (width >= BREAKPOINTS.desktop) return "pill";
  if (width >= BREAKPOINTS.tablet) return "floating";
  return "bottom";
}

/** First name for the greeting; falls back to the full string. */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

/** "₹500". Fees are whole rupees from the API. */
export function formatFee(rupees: number): string {
  return `₹${Math.round(rupees).toLocaleString("en-IN")}`;
}
