/* Website: a page that isn't showing is closed, so it is never "away" and loads afresh when reopened. */
const NEVER_AWAY = { current: false } as const;

export function useScreenReturn(_onReturn?: () => void): { readonly current: boolean } {
  return NEVER_AWAY;
}
