import { useEffect, useState } from "react";

import type { ColorToken } from "@/shared/theme";

// Resolved after mount: the server has no computed styles, and reading them during render would break hydration.
export function useResolvedColor(token: ColorToken): string | null {
  const [value, setValue] = useState<string | null>(null);

  useEffect(() => {
    const read = () =>
      setValue(
        getComputedStyle(document.documentElement).getPropertyValue(`--color-${token}`).trim() || null,
      );
    read();
    // Re-read when the system scheme changes or the user picks Light/Dark (data-theme on <html>).
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", read);
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      scheme.removeEventListener("change", read);
      observer.disconnect();
    };
  }, [token]);

  return value;
}
