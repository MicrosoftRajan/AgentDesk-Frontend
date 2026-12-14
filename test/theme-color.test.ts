/* Native theme colours (plan 68). NativeWind drops single-declaration CSS variables from the native
stylesheet, so useThemeColor.ts must read tokens.json and never a CSS variable. Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const tokens = JSON.parse(read("packages/design-tokens/tokens.json")) as {
  color: { themed: Record<string, { light: string; dark: string }>; fixed: Record<string, string> };
};
/* #RRGGBB or #RRGGBBAA: the forms React Native and react-native-svg both accept. */
const HEX = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i;

describe("native theme colours", () => {
  it("every themed token has a usable colour in light and dark", () => {
    for (const [name, value] of Object.entries(tokens.color.themed)) {
      assert.match(value.light, HEX, `${name} light`);
      assert.match(value.dark, HEX, `${name} dark`);
    }
  });

  it("every fixed token has a usable colour", () => {
    for (const [name, value] of Object.entries(tokens.color.fixed)) assert.match(value, HEX, name);
  });

  it("the native hook reads the tokens in the current theme, not CSS variables", () => {
    const hook = read("src/shared/hooks/useThemeColor.ts");
    assert.match(hook, /colorValue\(token, useTheme\(\)\.resolved\)/);
    assert.doesNotMatch(hook, /NativeVariable|from "nativewind"|--color-/);
  });

  it("the website hook still uses the CSS variable", () => {
    assert.match(read("src/shared/hooks/useThemeColor.web.ts"), /`var\(--color-\$\{token\}\)`/);
  });

  it("the native navigator follows the app theme", () => {
    const provider = read("src/shared/theme/ThemeProvider.tsx");
    assert.match(provider, /<NavigationThemeProvider value=\{navigationThemes\[value\.resolved\]\}>/);
    assert.match(provider, /background: colorValue\("canvas", theme\)/);
  });

  it("the temporary plan 65 logging is gone", () => {
    for (const path of ["src/app/_layout.tsx", "src/shared/components/ui/Icon.tsx"]) {
      assert.doesNotMatch(read(path), /console\.|ColorDiagnostic|loggedTones/, path);
    }
  });
});
