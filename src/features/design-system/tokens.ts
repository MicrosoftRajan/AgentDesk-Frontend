import {
  fixedColorTokens,
  fontSize,
  radius,
  spacing,
  themedColorTokens,
  typography,
  type ColorToken,
  type RadiusToken,
  type TypographyToken,
} from "@agentdesk/design-tokens";

/** Showcase data, derived from @agentdesk/design-tokens so the page can never drift from the tokens. */

const themedGroup = (title: string, match: (t: string) => boolean) => ({
  title,
  tokens: themedColorTokens.filter(match) as ColorToken[],
});
const fixedGroup = (title: string, prefixes: string[]) => ({
  title,
  tokens: fixedColorTokens.filter((t) => prefixes.some((p) => t.startsWith(p))) as ColorToken[],
});

const statusNames = ["success", "warning", "danger", "info"];

export const colorGroups: { title: string; tokens: ColorToken[] }[] = [
  themedGroup("Surfaces", (t) => t.startsWith("canvas") || t.startsWith("surface") || t === "overlay"),
  themedGroup("Text and lines", (t) => t.startsWith("text") || t === "border"),
  themedGroup("Accent", (t) => t.includes("accent")),
  themedGroup("Status", (t) => statusNames.some((s) => t.startsWith(s))),
  fixedGroup("Brand mark · same in both themes", ["brand-"]),
  fixedGroup("Glass · sign-in and sign-up only, same in both themes", ["glass-"]),
  fixedGroup("Hero button · same in both themes", ["hero-", "on-hero"]),
  fixedGroup("Onboarding · same in both themes", ["onboard-"]),
  fixedGroup("Google logo · sign-in button only", ["google-"]),
];

const weightName = { regular: "Regular", medium: "Medium", semibold: "SemiBold", bold: "Bold" } as const;

const uses: Record<TypographyToken, string> = {
  display: "Marketing and hero moments only",
  h1: "Page titles on wide screens",
  h2: "Page titles",
  h3: "Section and sheet titles",
  h4: "Card titles, dialog titles",
  body: "Reading text, inputs",
  "body-sm": "Supporting text",
  caption: "Meta, timestamps, hints",
  label: "Field labels, chips, tabs",
  button: "Button labels",
};

export const typeRamp = (Object.keys(typography) as TypographyToken[]).map((variant) => {
  const t = typography[variant];
  const size = fontSize[t.size as keyof typeof fontSize];
  const lineHeight = "lineHeight" in t ? t.lineHeight : size.lineHeight;
  const tracking = t.letterSpacing ? ` · ${t.letterSpacing}` : "";
  return {
    variant,
    spec: `${weightName[t.weight as keyof typeof weightName]} · ${size.size} / ${lineHeight}${tracking}`,
    use: uses[variant],
  };
});

export const spacingSteps = Object.entries(spacing)
  .filter(([, px]) => px > 0)
  .map(([step, px]) => ({ step, px, label: `${step} · ${px}px` }));

export const radiusSteps = (Object.keys(radius) as RadiusToken[]).map((name) => ({
  name,
  px: Math.min(radius[name], 40),
  label: name === "full" ? "full" : `${name} · ${radius[name]}`,
}));

export const shadowSteps = [
  { className: "shadow-card", label: "card", use: "Resting cards (light theme; dark relies on surface contrast)" },
  { className: "shadow-raised", label: "raised", use: "Toasts, floating controls" },
  { className: "shadow-overlay", label: "overlay", use: "Modals and sheets" },
];
