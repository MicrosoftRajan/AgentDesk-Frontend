/// <reference types="node" />
/* Design tokens (plan 26). The generated CSS must match tokens.json, every themed color needs a
light and a dark value, and the declared contrast pairs must hold. Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { contrastRatio, isThemePreference, resolveTheme } from "../packages/design-tokens/theme.ts";
import { renderTokensCss, renderWebCss } from "../packages/design-tokens/scripts/render.mjs";

const root = join(import.meta.dirname, "..", "packages", "design-tokens");
const tokens = JSON.parse(readFileSync(join(root, "tokens.json"), "utf8"));
const themed: Record<string, { light: string; dark: string }> = tokens.color.themed;
const THEMES = ["light", "dark"] as const;
const HEX = /^#[0-9A-F]{6}([0-9A-F]{2})?$/;

type Pair = [string, string];
type Exception = { pair: Pair; theme: "light" | "dark"; reason: string };
const exceptions: Exception[] = tokens.color.contrast.exceptions;

function isExcused(pair: Pair, theme: string) {
  return exceptions.some((e) => e.pair[0] === pair[0] && e.pair[1] === pair[1] && e.theme === theme);
}

describe("design tokens", () => {
  it("generated tokens.css is up to date (run `npm run tokens`)", () => {
    assert.equal(readFileSync(join(root, "tokens.css"), "utf8"), renderTokensCss(tokens));
  });

  it("generated tokens.web.css is up to date (run `npm run tokens`)", () => {
    assert.equal(readFileSync(join(root, "tokens.web.css"), "utf8"), renderWebCss(tokens));
  });

  it("gives every themed color an uppercase hex value in both themes", () => {
    for (const [name, value] of Object.entries(themed)) {
      for (const theme of THEMES) assert.match(value[theme], HEX, `${name}.${theme}`);
    }
    for (const [name, value] of Object.entries(tokens.color.fixed as Record<string, string>)) {
      assert.match(value, HEX, name);
    }
  });

  it("keeps orange out of the palette (no hue between 20° and 45° with real saturation)", () => {
    const all = [
      ...Object.values(themed).flatMap((v) => [v.light, v.dark]),
      // Google's logo colors are brand-mandated artwork for the sign-in button only.
      ...Object.entries(tokens.color.fixed as Record<string, string>)
        .filter(([name]) => !name.startsWith("google-"))
        .map(([, hex]) => hex),
    ];
    for (const hex of all) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r!, g!, b!);
      const min = Math.min(r!, g!, b!);
      if (max - min < 0.35 || max !== r) continue;
      const hue = (60 * ((g! - b!) / (max - min)) + 360) % 360;
      // Status warning (#B86E00) is amber at ~36°; it is the only allowed warm hue and only for warnings.
      if (hex === themed.warning!.light) continue;
      assert.ok(hue < 20 || hue > 45, `${hex} looks orange (hue ${hue.toFixed(0)}°)`);
    }
  });

  it("text pairs reach 4.5:1 in both themes (documented exceptions keep 3:1)", () => {
    for (const pair of tokens.color.contrast.text as Pair[]) {
      for (const theme of THEMES) {
        const ratio = contrastRatio(themed[pair[0]]![theme], themed[pair[1]]![theme]);
        const floor = isExcused(pair, theme) ? 3 : 4.5;
        assert.ok(ratio >= floor, `${pair[0]} on ${pair[1]} (${theme}): ${ratio.toFixed(2)} < ${floor}`);
      }
    }
  });

  it("graphic pairs (icons, dots, placeholders) reach 3:1 in both themes", () => {
    for (const pair of tokens.color.contrast.graphic as Pair[]) {
      for (const theme of THEMES) {
        const ratio = contrastRatio(themed[pair[0]]![theme], themed[pair[1]]![theme]);
        assert.ok(ratio >= 3, `${pair[0]} on ${pair[1]} (${theme}): ${ratio.toFixed(2)} < 3`);
      }
    }
  });

  it("uses the 4px spacing grid and the brief's radius and motion values", () => {
    for (const [step, px] of Object.entries(tokens.spacing.scale as Record<string, number>)) {
      assert.equal(px, Number(step) * 4, `spacing ${step}`);
    }
    assert.deepEqual(tokens.radius, { none: 0, sm: 8, md: 12, lg: 16, xl: 20, "2xl": 24, full: 9999 });
    assert.deepEqual(tokens.motion.duration, { fast: 120, normal: 200, slow: 300, splash: 600 });
    assert.deepEqual(tokens.size.button, { sm: 36, md: 44, lg: 48 });
  });
});

describe("theme preference", () => {
  it("follows the device for System and an explicit choice otherwise", () => {
    assert.equal(resolveTheme("system", "dark"), "dark");
    assert.equal(resolveTheme("system", "light"), "light");
    assert.equal(resolveTheme("system", null), "light");
    assert.equal(resolveTheme("light", "dark"), "light");
    assert.equal(resolveTheme("dark", "light"), "dark");
  });

  it("accepts only the three stored values", () => {
    for (const ok of ["light", "dark", "system"]) assert.equal(isThemePreference(ok), true);
    for (const bad of ["Dark", "", null, undefined, 1, "auto"]) assert.equal(isThemePreference(bad), false, String(bad));
  });
});
