import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";

/**
 * Plan 68, phase 3. Phones keep earlier screens open under the current one. While a screen is covered
 * (`away.current` is true) it must not refetch on live events; when the user comes back, `onReturn` runs
 * once so it catches up. The website uses useScreenReturn.web.ts: covered pages are closed there.
 */
export function useScreenReturn(onReturn?: () => void): { readonly current: boolean } {
  const away = useRef(false);
  const handler = useRef(onReturn);
  useEffect(() => {
    handler.current = onReturn;
  }, [onReturn]);

  useFocusEffect(
    useCallback(() => {
      if (away.current) {
        away.current = false;
        handler.current?.();
      }
      return () => {
        away.current = true;
      };
    }, []),
  );

  return away;
}
