import type { TextTone } from "@/shared/components/ui/Text";
import { useTheme } from "@/shared/theme";

/** Plan 52: desktop navbar colours. Light theme: a light pill with black (`text`) labels. Dark theme:
the dark brand-ink pill with the fixed glass palette for content on dark. */
export function usePillTone() {
  const light = useTheme().resolved !== "dark";
  return light
    ? {
        light,
        bar: "border-border bg-surface",
        on: "bg-surface-secondary",
        hover: "web:hover:bg-surface-secondary active:bg-surface-secondary",
        focus: "web:focus-visible:outline-accent",
        text: "default" as TextTone,
        muted: "default" as TextTone,
      }
    : {
        light,
        bar: "border-glass-border bg-brand-ink",
        on: "bg-glass-fill-strong",
        hover: "web:hover:bg-glass-fill active:bg-glass-fill",
        focus: "web:focus-visible:outline-glass-text",
        text: "glass" as TextTone,
        muted: "glassMuted" as TextTone,
      };
}
