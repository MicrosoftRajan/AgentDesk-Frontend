/**
 * Turns tokens.json into the two generated stylesheets. Pure functions, so the test can
 * compare their output with the committed files.
 *
 * - tokens.css: Tailwind v4 `@theme` (light values) plus the dark values under
 *   `prefers-color-scheme`. Imported by src/global.css; NativeWind compiles it for native.
 * - tokens.web.css: web-only overrides. `:root[data-theme]` lets an explicit Light/Dark choice
 *   beat the system setting, and the Inter families get system fallbacks. Native never loads it.
 */

const HEADER = "/* GENERATED from tokens.json by scripts/build-css.mjs. Do not edit by hand. */";

const px = (n) => (n === 0 ? "0px" : `${n}px`);
const lower = (hex) => hex.toLowerCase();

function themedColors(tokens, mode) {
  return Object.entries(tokens.color.themed).map(([name, v]) => `--color-${name}: ${lower(v[mode])};`);
}

function block(selector, lines, indent = "") {
  const inner = lines.map((l) => (l === "" ? "" : `${indent}  ${l}`)).join("\n");
  return `${indent}${selector} {\n${inner}\n${indent}}`;
}

export function renderTokensCss(tokens) {
  const colors = [
    "--color-*: initial;",
    ...themedColors(tokens, "light"),
    ...Object.entries(tokens.color.fixed).map(([name, v]) => `--color-${name}: ${lower(v)};`),
  ];

  const fonts = Object.entries(tokens.font.family).map(([name, family]) => `--font-${name}: "${family}";`);

  const sizes = Object.entries(tokens.fontSize).flatMap(([name, v]) => [
    `--text-${name}: ${px(v.size)};`,
    `--text-${name}--line-height: ${px(v.lineHeight)};`,
  ]);

  const type = Object.entries(tokens.typography).flatMap(([name, v]) => {
    const base = tokens.fontSize[v.size];
    const lines = [
      `--text-${name}: ${px(base.size)};`,
      `--text-${name}--line-height: ${px(v.lineHeight ?? base.lineHeight)};`,
    ];
    if (v.letterSpacing) lines.push(`--text-${name}--letter-spacing: ${v.letterSpacing}px;`);
    return lines;
  });

  const radius = Object.entries(tokens.radius).map(([name, v]) => `--radius-${name}: ${px(v)};`);
  const shadow = Object.entries(tokens.shadow).map(([name, v]) => `--shadow-${name}: ${v};`);
  const ease = Object.entries(tokens.motion.easing).map(
    ([name, v]) => `--ease-${name}: cubic-bezier(${v.join(", ")});`,
  );

  const theme = [
    ...fonts,
    "",
    `--spacing: ${px(tokens.spacing.base)};`,
    "",
    ...sizes,
    ...type,
    "",
    "--radius-*: initial;",
    ...radius,
    "",
    "--shadow-*: initial;",
    ...shadow,
    "",
    ...ease,
    `--default-transition-duration: ${tokens.motion.duration.normal}ms;`,
    `--default-transition-timing-function: cubic-bezier(${tokens.motion.easing.standard.join(", ")});`,
  ];

  const dark = block(
    ":root",
    [block("@media (prefers-color-scheme: dark)", themedColors(tokens, "dark"))].flatMap((s) => s.split("\n")),
  );

  return [
    HEADER,
    "",
    "/* Colors are static so every variable exists at runtime (useThemeColor reads them by name). */",
    block("@theme static", colors),
    "",
    block("@theme", theme),
    "",
    "/* Dark values. Native follows this through react-native-css's colorScheme. */",
    block("@layer theme", dark.split("\n")),
    "",
  ].join("\n");
}

export function renderWebCss(tokens) {
  const fallback = tokens.font.webFallback;
  const fonts = Object.entries(tokens.font.family).map(
    ([name, family]) => `--font-${name}: "${family}", ${fallback};`,
  );

  return [
    HEADER,
    "/* Web only, loaded by ThemeProvider.web.tsx. Unlayered, so it wins over the theme layer. */",
    "",
    block(":root", fonts),
    "",
    block(':root[data-theme="light"]', ["color-scheme: light;", ...themedColors(tokens, "light")]),
    "",
    block(':root[data-theme="dark"]', ["color-scheme: dark;", ...themedColors(tokens, "dark")]),
    "",
    block(":root:not([data-theme])", ["color-scheme: light dark;"]),
    "",
  ].join("\n");
}
