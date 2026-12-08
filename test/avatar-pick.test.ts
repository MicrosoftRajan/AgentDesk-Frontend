/// <reference types="node" />
/* Default avatar choice (plan 24). Run with `npm test`. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";

import { defaultAvatarIndex } from "../src/shared/components/ui/avatar-pick.ts";

const YUVRAJ = "3ef93295-9db7-48e2-84c0-c100fc847e4c";

describe("defaultAvatarIndex", () => {
  it("gives the same picture for the same user every time", () => {
    const first = defaultAvatarIndex(YUVRAJ, 8);
    for (let i = 0; i < 5; i++) assert.equal(defaultAvatarIndex(YUVRAJ, 8), first);
  });

  it("ignores letter case and surrounding spaces in the ID", () => {
    assert.equal(defaultAvatarIndex(` ${YUVRAJ.toUpperCase()} `, 8), defaultAvatarIndex(YUVRAJ, 8));
  });

  it("always returns a number from 0 to count - 1", () => {
    for (let i = 0; i < 500; i++) {
      const n = defaultAvatarIndex(randomUUID(), 8);
      assert.ok(Number.isInteger(n) && n >= 0 && n < 8, `got ${n}`);
    }
    assert.equal(defaultAvatarIndex("", 8) >= 0, true);
  });

  it("spreads users across all 8 pictures", () => {
    const counts = new Array<number>(8).fill(0);
    for (let i = 0; i < 2000; i++) counts[defaultAvatarIndex(randomUUID(), 8)]!++;
    // Perfectly even would be 250 each; allow wide room but require every picture to be used fairly.
    for (const c of counts) assert.ok(c > 150 && c < 350, `uneven spread: ${counts.join(",")}`);
  });

  it("rejects a count that is not a positive whole number", () => {
    assert.throws(() => defaultAvatarIndex(YUVRAJ, 0), RangeError);
    assert.throws(() => defaultAvatarIndex(YUVRAJ, 2.5), RangeError);
  });
});
