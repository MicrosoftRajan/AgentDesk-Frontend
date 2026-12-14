import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import { RefreshControl, type RefreshControlProps } from "react-native";

import { useScreenReturn } from "./useScreenReturn";
import { useThemeColor } from "./useThemeColor";

/* Plan 68, phase 4. Phones only; the website uses usePullToRefresh.web.ts. The data hooks register how
to refetch in the background; pulling a list down runs that for the screen on show. */

type Target = { refresh: () => unknown; away: { readonly current: boolean } };

const targets = new Set<Target>();

/** Used by the data hooks: `refresh` refetches in the background and may return a promise. */
export function usePullTarget(refresh: () => unknown): void {
  const away = useScreenReturn();
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);
  useEffect(() => {
    const target: Target = { refresh: () => latest.current(), away };
    targets.add(target);
    return () => {
      targets.delete(target);
    };
  }, [away]);
}

/** Pass to a vertical ScrollView as `refreshControl`. What is on screen stays there while it refetches. */
export function usePullToRefresh(): ReactElement<RefreshControlProps> | undefined {
  const [refreshing, setRefreshing] = useState(false);
  const accent = useThemeColor("accent");
  const surface = useThemeColor("surface");

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // Screens covered by this one are skipped: they refetch when the user returns to them.
    const shown = [...targets].filter((target) => !target.away.current);
    void Promise.allSettled(shown.map(async (target) => target.refresh())).then(() => setRefreshing(false));
  }, []);

  return <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent} colors={[accent]} progressBackgroundColor={surface} />;
}
