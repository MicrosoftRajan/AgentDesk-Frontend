/*
 * Onboarding pages and navigation as data. Pure, so `npm test` can check it.
 * Copy is fixed product text: no doctors, patients or times are shown here.
 */

/**
 * What fills the picture area of a page:
 * - rings: the AgentDesk mark in soft rings, with the headline below it
 * - care: the doctor-and-patient illustration under the headline
 * - connect: the meeting illustration on a tilted card, under the headline
 */
export type SlideVisual = "rings" | "care" | "connect";

export type Slide = {
  key: string;
  title: string;
  visual: SlideVisual;
  /** "next" shows the round »› button; "slide" shows the slide-to-start bar. */
  action: "next" | "slide";
};

export const SLIDES: readonly Slide[] = [
  { key: "welcome", title: "Your Health, Our Priority.", visual: "rings", action: "next" },
  { key: "care", title: "Every Beat Matters.", visual: "care", action: "next" },
  { key: "connect", title: "Life in Every Flow.", visual: "connect", action: "slide" },
];

export type OnboardingState = {
  page: number;
  /** True once the last page is finished (or Skip is pressed): sign-up opens. */
  leaving: boolean;
};

export type OnboardingAction = { type: "next" } | { type: "back" } | { type: "goto"; page: number } | { type: "skip" };

export const initialOnboarding: OnboardingState = { page: 0, leaving: false };

export function onboardingReducer(state: OnboardingState, action: OnboardingAction): OnboardingState {
  if (state.leaving) return state;
  const last = SLIDES.length - 1;
  switch (action.type) {
    case "next":
      return state.page >= last ? { ...state, leaving: true } : { ...state, page: state.page + 1 };
    case "back":
      return state.page > 0 ? { ...state, page: state.page - 1 } : state;
    case "goto":
      return Number.isInteger(action.page) && action.page >= 0 && action.page <= last ? { ...state, page: action.page } : state;
    case "skip":
      return { ...state, leaving: true };
  }
}
