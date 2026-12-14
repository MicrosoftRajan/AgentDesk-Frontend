/* Website: nothing to pull; the browser's own reload does this. Phones use usePullToRefresh.tsx. */

export function usePullTarget(_refresh: () => unknown): void {}

export function usePullToRefresh(): undefined {
  return undefined;
}
