import { useState } from "react";

import { IconButton, Icon, Tabs } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";
import { useTheme, type ThemePreference } from "@/shared/theme";

import { MenuItem, Popover, useAnchor } from "./Popover";

export const themeOptions: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: "system", label: "System", icon: "monitor" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
];

/**
 * Light / Dark / System. `menu` is an icon button with a popover (headers); `segmented` is an
 * inline control (Settings). Both write through useTheme(), which persists the choice.
 */
export function ThemeSelector({ variant = "menu" }: { variant?: "menu" | "segmented" }) {
  const theme = useTheme();
  const { ref: anchorRef, rect: anchorRect, measure: measureAnchor } = useAnchor();
  const [open, setOpen] = useState(false);

  if (variant === "segmented") {
    return (
      <Tabs
        accessibilityLabel="Appearance"
        value={theme.preference}
        options={themeOptions}
        onChange={theme.setPreference}
      />
    );
  }

  return (
    <>
      <IconButton
        ref={anchorRef}
        accessibilityLabel={`Appearance: ${theme.preference}`}
        variant="ghost"
        icon={<Icon name={theme.resolved === "dark" ? "moon" : "sun"} tone="secondary" />}
        onPress={() => measureAnchor(() => setOpen(true))}
      />
      <Popover visible={open} onClose={() => setOpen(false)} anchor={anchorRect} width={200} label="Appearance">
        {themeOptions.map((option) => (
          <MenuItem
            key={option.value}
            label={option.label}
            icon={option.icon}
            selected={theme.preference === option.value}
            onPress={() => {
              theme.setPreference(option.value);
              setOpen(false);
            }}
          />
        ))}
      </Popover>
    </>
  );
}
