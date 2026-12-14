/// <reference types="node" />
/* Full-colour icon art (plan 67). Run with `npm test`. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { darkArtKeys, hasDarkArt, iconArt } from "../src/shared/icons/art-model.ts";
import { iconNames } from "../src/shared/icons/paths.ts";

const root = join(import.meta.dirname, "..");
const artSource = readFileSync(join(root, "src/shared/icons/art.ts"), "utf8");

describe("icon art", () => {
  it("has a registered file on disk for every icon, on every ground", () => {
    for (const name of iconNames) {
      for (const tone of ["default", "lightMuted", "glass"]) {
        const choice = iconArt(name, tone);
        if (!choice) continue;
        const files = [choice.key, ...(hasDarkArt(choice.key) ? [`${choice.key}-dark`] : [])];
        for (const file of files) {
          assert.ok(existsSync(join(root, "assets/icons", `${file}.png`)), `${file}.png is missing`);
          assert.ok(artSource.includes(`icons/${file}.png`), `${file}.png is not in art.ts`);
        }
      }
    }
    assert.equal(darkArtKeys.length, artSource.match(/-dark\.png/g)?.length);
  });

  it("keeps the one-colour glyph for status tones and filled accents", () => {
    for (const tone of ["success", "warning", "danger", "info", "onAccent", "onHero", "lightOnAccent", "lightDanger", "glassDanger"]) {
      for (const name of iconNames) assert.equal(iconArt(name, tone), null, `${name} on ${tone}`);
    }
  });

  it("separates visits from dates, and the bell from the empty bell", () => {
    assert.equal(iconArt("appointment", "accent")?.key, "appointment");
    assert.equal(iconArt("calendar", "accent")?.key, "calendar");
    assert.equal(iconArt("bell", "secondary"), null);
    assert.equal(iconArt("bell-empty", "secondary")?.key, "bell-empty");
  });

  it("uses the sign-up email icon only on the always-light screens", () => {
    assert.deepEqual(iconArt("mail", "lightMuted"), { key: "email", ground: "light" });
    assert.deepEqual(iconArt("mail", "secondary"), { key: "envelope", ground: "theme" });
    assert.deepEqual(iconArt("lock", "glassMuted"), { key: "password", ground: "dark" });
  });
});
