/// <reference types="node" />
/* Onboarding pages, navigation and the slide-to-start bar (prompts 42 and 43). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { initialOnboarding, onboardingReducer, SLIDES } from "../src/features/onboarding/lib/flow.ts";
import {
  SLIDE_THRESHOLD,
  slideCompletes,
  slideOffset,
  slideProgress,
  slideTrack,
} from "../src/features/onboarding/lib/slide.ts";

describe("onboarding flow", () => {
  it("has three pages with the chosen headlines, ending on the slide bar", () => {
    assert.deepEqual(
      SLIDES.map((s) => [s.title, s.visual, s.action]),
      [
        ["Your Health, Our Priority.", "rings", "next"],
        ["Every Beat Matters.", "care", "next"],
        ["Life in Every Flow.", "connect", "slide"],
      ],
    );
  });

  it("goes page by page, then leaves after the last page", () => {
    let state = initialOnboarding;
    const pages = [state.page];
    for (let i = 0; i < 2; i++) {
      state = onboardingReducer(state, { type: "next" });
      pages.push(state.page);
    }
    assert.deepEqual(pages, [0, 1, 2]);
    assert.equal(state.leaving, false);
    assert.equal(onboardingReducer(state, { type: "next" }).leaving, true);
  });

  it("stops Back at the first page", () => {
    assert.deepEqual(onboardingReducer(initialOnboarding, { type: "back" }), initialOnboarding);
    const second = onboardingReducer(initialOnboarding, { type: "next" });
    assert.equal(onboardingReducer(second, { type: "back" }).page, 0);
  });

  it("only jumps to real pages from the dots", () => {
    assert.equal(onboardingReducer(initialOnboarding, { type: "goto", page: 2 }).page, 2);
    for (const page of [-1, 3, 1.5, Number.NaN]) {
      assert.deepEqual(onboardingReducer(initialOnboarding, { type: "goto", page }), initialOnboarding, String(page));
    }
  });

  it("Skip leaves from any page, and nothing changes once leaving", () => {
    const leaving = onboardingReducer(initialOnboarding, { type: "skip" });
    assert.equal(leaving.leaving, true);
    for (const action of [{ type: "next" }, { type: "back" }, { type: "goto", page: 1 }] as const) {
      assert.equal(onboardingReducer(leaving, action), leaving);
    }
  });
});

describe("slide to start", () => {
  it("measures the track inside the bar's padding", () => {
    assert.equal(slideTrack(320, 52, 6), 256);
    assert.equal(slideTrack(40, 52, 6), 0, "never negative on a tiny bar");
  });

  it("keeps the knob on the track", () => {
    assert.equal(slideOffset(-30, 256), 0);
    assert.equal(slideOffset(100, 256), 100);
    assert.equal(slideOffset(900, 256), 256);
  });

  it("reports progress from 0 to 1, and 0 before the bar is measured", () => {
    assert.equal(slideProgress(0, 256), 0);
    assert.equal(slideProgress(128, 256), 0.5);
    assert.equal(slideProgress(256, 256), 1);
    assert.equal(slideProgress(50, 0), 0);
  });

  it("finishes only when let go near the check", () => {
    assert.equal(slideCompletes(0.5), false);
    assert.equal(slideCompletes(SLIDE_THRESHOLD - 0.01), false);
    assert.equal(slideCompletes(SLIDE_THRESHOLD), true);
    assert.equal(slideCompletes(1), true);
  });
});
