/// <reference types="node" />
/* Launch screen phases, sizing and the startup timeout (plan 61). Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  ENTRANCE_MS,
  entranceMs,
  hasLaunched,
  initialLaunch,
  launchMarkSize,
  launchReducer,
  markLaunched,
  resetLaunched,
  FILL_ENTER,
  FILL_HOLD,
  waterPath,
  type LaunchEvent,
  type LaunchState,
} from "../src/features/launch/launch-model.ts";
import { withTimeout } from "../src/shared/lib/timeout.ts";

const run = (...events: LaunchEvent["type"][]): LaunchState =>
  events.reduce((s, type) => launchReducer(s, { type } as LaunchEvent), initialLaunch);

describe("launch phases", () => {
  it("stays while only one of entered / ready is true", () => {
    assert.equal(run("entered").phase, "showing");
    assert.equal(run("ready").phase, "showing");
  });

  it("leaves once both are true, in either order", () => {
    assert.equal(run("entered", "ready").phase, "leaving");
    assert.equal(run("ready", "entered").phase, "leaving");
  });

  it("is done only after the exit fade, and ignores a stray left", () => {
    assert.equal(run("left").phase, "showing");
    assert.equal(run("ready", "entered", "left").phase, "done");
    assert.deepEqual(run("ready", "entered", "left", "slow", "ready"), run("ready", "entered", "left"));
  });

  it("marks a slow start but never leaves before ready", () => {
    const slow = run("entered", "slow");
    assert.equal(slow.slow, true);
    assert.equal(slow.phase, "showing");
    assert.equal(run("ready", "slow").slow, false);
  });

  it("has no entrance wait under reduced motion", () => {
    assert.equal(entranceMs(true), 0);
    assert.equal(entranceMs(false), ENTRANCE_MS);
    assert.ok(ENTRANCE_MS < 1000);
  });
});

describe("launch sizing and once per start", () => {
  it("sizes the mark from the short side, clamped 72–120", () => {
    assert.equal(launchMarkSize(320, 568), 72);
    assert.equal(launchMarkSize(390, 844), 86);
    assert.equal(launchMarkSize(1440, 900), 120);
    assert.equal(launchMarkSize(900, 1440), 120);
  });

  it("shows once per app start", () => {
    resetLaunched();
    assert.equal(hasLaunched(), false);
    markLaunched();
    assert.equal(hasLaunched(), true);
    resetLaunched();
  });
});

describe("water inside the shield", () => {
  const ys = (d: string) => [...d.matchAll(/[ML]([\d.]+) ([\d.-]+)/g)].map((m) => Number(m[2]));
  const surface = (d: string) => ys(d).slice(0, 17);

  it("is a closed path across the shield's box", () => {
    const d = waterPath(0.5, 0);
    assert.match(d, /^M8\.20 /);
    assert.match(d, /Z$/);
    assert.equal(surface(d).length, 17);
  });

  it("rises with the level: empty sits at the bottom, full clears the top", () => {
    const low = Math.min(...surface(waterPath(0, 0)));
    const mid = Math.min(...surface(waterPath(0.5, 0)));
    const full = Math.max(...surface(waterPath(1, 0)));
    assert.ok(low > 40, `empty crest ${low}`);
    assert.ok(mid < low);
    assert.ok(full <= 7.6, `full trough ${full} must clear the shield top`);
    assert.deepEqual(waterPath(-1, 0), waterPath(0, 0));
    assert.deepEqual(waterPath(2, 0), waterPath(1, 0));
  });

  it("loops seamlessly: phase 0 and 1 draw the same wave", () => {
    assert.equal(waterPath(0.6, 0), waterPath(0.6, 1));
    assert.notEqual(waterPath(0.6, 0), waterPath(0.6, 0.25));
  });

  it("never claims to be done before startup is ready", () => {
    assert.ok(FILL_ENTER < FILL_HOLD && FILL_HOLD < 1);
  });
});

describe("startup cannot hang", () => {
  it("rejects a promise that never settles", async () => {
    await assert.rejects(withTimeout(new Promise(() => {}), 10), /TIMEOUT/);
  });

  it("passes through a fast result", async () => {
    assert.equal(await withTimeout(Promise.resolve(7), 1000), 7);
  });

  it("wraps the session restore and keeps the native splash to fonts only", () => {
    const auth = readFileSync(new URL("../src/shared/auth/AuthProvider.tsx", import.meta.url), "utf8");
    assert.match(auth, /withTimeout\(loadUser\(\), RESTORE_TIMEOUT_MS\)/);
    const layout = readFileSync(new URL("../src/app/_layout.tsx", import.meta.url), "utf8");
    assert.match(layout, /if \(fontsSettled\) SplashScreen\.hideAsync\(\)/);
    assert.match(layout, /<LaunchScreen ready=\{ready\}/);
  });

  it("uses tokens only, the theme canvas, and no stored flag on the launch screen", () => {
    for (const file of ["LaunchScreen.tsx", "LaunchScreen.web.tsx"]) {
      const src = readFileSync(new URL(`../src/features/launch/${file}`, import.meta.url), "utf8");
      assert.doesNotMatch(src, /AsyncStorage|SecureStore|localStorage/);
      assert.match(src, /useReducedMotion\(\)/);
      assert.doesNotMatch(src, /#[0-9A-Fa-f]{6}/, `${file} hardcodes a colour`);
      assert.match(src, /bg-canvas/, `${file} follows the theme canvas`);
      assert.match(src, /clipPath="url\(#launchShield\)"/, `${file} keeps the water inside the shield`);
    }
  });
});
