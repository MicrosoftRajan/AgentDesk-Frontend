import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { BAND_RATIO, bandTranslate, shimmerTiming } from "../src/shared/components/ui/skeletons/shimmer.ts";
import { blockClass, defaultWidth } from "../src/shared/components/ui/skeletons/types.ts";

const DIR = join(import.meta.dirname, "../src/shared/components/ui/skeletons");
const read = (f: string) => readFileSync(join(DIR, f), "utf8");

describe("shimmer timing (plan 60)", () => {
  it("derives sweep and pause from motion tokens", () => {
    assert.deepEqual(shimmerTiming({ splash: 600, slow: 300 }), { sweep: 1200, pause: 300 });
  });

  it("starts fully off the left edge and ends fully off the right edge", () => {
    const width = 200;
    assert.equal(bandTranslate(0, width), -width * BAND_RATIO);
    assert.equal(bandTranslate(1, width), width);
  });

  it("moves left to right without going back", () => {
    let last = -Infinity;
    for (let p = 0; p <= 1; p += 0.05) {
      const x = bandTranslate(p, 320);
      assert.ok(x > last);
      last = x;
    }
  });

  it("is a worklet, so the native band runs on the UI thread", () => {
    assert.match(read("shimmer.ts"), /"worklet"/);
  });
});

describe("skeleton classes never fight the caller's (plan 60)", () => {
  // `cn` only joins strings, so a default and an override for the same property would be decided by
  // stylesheet order. These caught circles rendering as squares and lines ignoring their width.
  it("adds h-4 and rounded-sm only when the caller sets neither", () => {
    assert.equal(blockClass({}), "overflow-hidden bg-surface-secondary h-4 rounded-sm");
    assert.equal(blockClass({ className: "size-10 rounded-full" }), "overflow-hidden bg-surface-secondary size-10 rounded-full");
    assert.equal(blockClass({ className: "h-9 w-22 rounded-full" }), "overflow-hidden bg-surface-secondary h-9 w-22 rounded-full");
  });

  it("circle, radius and an explicit height replace the defaults", () => {
    assert.equal(blockClass({ circle: true, height: 40 }), "overflow-hidden bg-surface-secondary rounded-full");
    assert.equal(blockClass({ radius: "lg", className: "h-12 w-full" }), "overflow-hidden bg-surface-secondary rounded-lg h-12 w-full");
  });

  it("a default width yields to any width the caller gives", () => {
    assert.equal(defaultWidth(undefined, "w-full"), "w-full");
    assert.equal(defaultWidth("mt-3", "w-full"), "w-full");
    for (const c of ["w-1/2", "size-4", "flex-1", "min-w-0 flex-[2]"]) assert.equal(defaultWidth(c, "w-full"), "", c);
  });
});

describe("skeleton primitives (plan 60)", () => {
  for (const file of ["SkeletonBlock.tsx", "SkeletonBlock.web.tsx"]) {
    it(`${file} is hidden from assistive technology`, () => {
      const src = read(file);
      assert.match(src, /aria-hidden/);
      assert.match(src, /accessibilityElementsHidden/);
      assert.match(src, /importantForAccessibility="no-hide-descendants"/);
    });

    it(`${file} respects Reduce Motion`, () => {
      assert.match(read(file), /useReducedMotion|useShimmerProgress/);
    });
  }

  it("the native clock stops under Reduce Motion and cancels on unmount", () => {
    const src = read("ShimmerClock.tsx");
    assert.match(src, /useReducedMotion\(\)/);
    assert.match(src, /return \(\) => cancelAnimation\(progress\)/);
    assert.match(src, /if \(reduced\) return null/);
  });

  it("the web shimmer runs no JS frame loop", () => {
    const src = read("SkeletonBlock.web.tsx");
    assert.doesNotMatch(src, /setInterval|requestAnimationFrame/);
    assert.match(src, /reduced \? null/);
  });

  it("uses only theme tokens: no raw colours, no spinners", () => {
    for (const f of ["SkeletonBlock.tsx", "SkeletonBlock.web.tsx", "shapes.tsx", "SkeletonGroup.tsx"]) {
      // Comments may name the resolved values for reviewers; code may not use them.
      const src = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, `${f} has a raw hex colour`);
      assert.doesNotMatch(src, /rgba?\(/, `${f} has a raw rgb colour`);
      assert.doesNotMatch(src, /ActivityIndicator/, f);
    }
    assert.match(read("types.ts"), /bg-surface-secondary/);
    for (const f of ["SkeletonBlock.tsx", "SkeletonBlock.web.tsx"]) assert.match(read(f), /className=\{blockClass\(/, f);
    assert.match(read("SkeletonBlock.tsx"), /useThemeColor\(useTheme\(\)\.resolved === "dark" \? "border" : "surface"\)/);
  });

  it("groups announce one loading label and are busy", () => {
    const src = read("SkeletonGroup.tsx");
    assert.match(src, /accessible accessibilityLabel=\{label\} aria-busy/);
    assert.match(src, /ShimmerClockProvider/);
  });

  it("the old import path still exports the skeletons", () => {
    const shim = readFileSync(join(DIR, "../Skeleton.tsx"), "utf8");
    assert.match(shim, /export \* from "\.\/skeletons"/);
    const index = read("index.ts");
    for (const name of ["Skeleton", "SkeletonGroup"]) assert.match(index, new RegExp(`\\b${name}\\b`));
    const shapes = read("shapes.tsx");
    for (const name of [
      "SkeletonText",
      "SkeletonLine",
      "SkeletonAvatar",
      "SkeletonButton",
      "SkeletonBadge",
      "SkeletonImage",
      "SkeletonCard",
      "SkeletonListItem",
      "SkeletonTableRow",
    ]) {
      assert.match(shapes, new RegExp(`export function ${name}\\b`), name);
    }
  });
});
