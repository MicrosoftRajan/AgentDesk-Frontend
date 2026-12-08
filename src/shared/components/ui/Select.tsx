import { useState } from "react";
import { Pressable, View } from "react-native";

import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import { Icon } from "./Icon";
import { Field, fieldBorder, fieldTones, type FieldTone } from "./Input";
import { Text } from "./Text";

export type SelectOption<T extends string> = { label: string; value: T };

export type SelectProps<T extends string> = {
  label: string;
  value: T | null;
  options: ReadonlyArray<SelectOption<T>>;
  onChange: (value: T) => void;
  placeholder?: string;
  icon?: IconName;
  hint?: string;
  error?: string;
  disabled?: boolean;
  tone?: FieldTone;
  className?: string;
};

/** Inline-expanding picker for short option lists (up to ~7). Longer lists belong in a BottomSheet. */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = "Select",
  icon,
  hint,
  error,
  disabled = false,
  tone = "default",
  className,
}: SelectProps<T>) {
  const t = fieldTones[tone];
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value);

  return (
    <Field label={label} hint={hint} error={error} disabled={disabled} tone={tone} className={className}>
      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel={label}
        accessibilityValue={{ text: current?.label }}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => setOpen((o) => !o)}
        className={cn(
          "h-12 flex-row items-center gap-3 rounded-md border px-4 native:corner-squircle",
          "web:transition-colors web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
          t.field,
          fieldBorder(tone, { error, focused: open }),
        )}
      >
        {icon ? <Icon name={icon} tone={t.icon} /> : null}
        <Text variant="body" tone={current ? t.label : t.hint} className="flex-1" numberOfLines={1}>
          {current?.label ?? placeholder}
        </Text>
        <Icon name={open ? "chevron-up" : "chevron-down"} tone={t.icon} />
      </Pressable>
      {open ? (
        <View
          accessibilityRole="menu"
          className={cn("overflow-hidden rounded-md border py-1 native:corner-squircle", t.field, t.border)}
        >
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="menuitem"
                accessibilityState={{ selected }}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={cn(
                  "min-h-11 flex-row items-center justify-between px-4 active:opacity-60 web:hover:opacity-80",
                  selected && t.chip,
                )}
              >
                <Text variant="body" tone={t.label}>
                  {option.label}
                </Text>
                {selected ? <Icon name="check" tone={tone === "glass" ? "glass" : tone === "light" ? "lightAccent" : "accent"} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </Field>
  );
}
