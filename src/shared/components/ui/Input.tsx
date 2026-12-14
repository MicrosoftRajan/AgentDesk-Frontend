import { useState, type ReactNode } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";

import { useThemeColor } from "@/shared/hooks/useThemeColor";
import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import { EyeAnimation } from "./EyeAnimation";
import { Icon } from "./Icon";
import { Text } from "./Text";

/* Shared by Input, Textarea, and Select. `glass` is only for the dark sign-in frame; `light` is for onboarding, sign-up and setup. */
export const fieldTones = {
  default: {
    field: "bg-surface",
    border: "border-border",
    focus: "border-accent",
    error: "border-danger",
    chip: "bg-surface-secondary",
    input: "text-text",
    placeholder: "text-tertiary",
    label: "default",
    hint: "secondary",
    icon: "secondary",
    errorText: "danger",
  },
  glass: {
    field: "bg-glass-fill",
    border: "border-glass-border",
    focus: "border-brand-glow",
    error: "border-glass-danger",
    chip: "bg-glass-fill-strong",
    input: "text-glass-text",
    placeholder: "glass-muted",
    label: "glass",
    hint: "glassMuted",
    icon: "glassMuted",
    errorText: "glassDanger",
  },
  /* Always-light onboarding and sign-up, independent of the app theme. */
  light: {
    field: "bg-onboard-light-field",
    border: "border-onboard-light-field-border",
    focus: "border-onboard-light-accent",
    error: "border-onboard-light-danger",
    chip: "bg-onboard-light-chip",
    input: "text-onboard-light-ink",
    placeholder: "onboard-light-tertiary",
    label: "light",
    hint: "lightMuted",
    icon: "lightMuted",
    errorText: "lightDanger",
  },
} as const;

export type FieldTone = keyof typeof fieldTones;

/** Label above, then the control, then an error or hint below. */
export function Field({
  label,
  hint,
  error,
  disabled,
  tone = "default",
  className,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  tone?: FieldTone;
  className?: string;
  children: ReactNode;
}) {
  const t = fieldTones[tone];
  return (
    <View className={cn("gap-2", disabled && "opacity-40", className)}>
      <Text variant="label" tone={t.label}>
        {label}
      </Text>
      {children}
      {error ? (
        <Text variant="caption" tone={t.errorText}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone={t.hint}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/** Border class for a field box in its current state. */
export function fieldBorder(tone: FieldTone, state: { error?: string; focused: boolean }) {
  const t = fieldTones[tone];
  return state.error ? t.error : state.focused ? t.focus : t.border;
}

export type InputProps = Omit<TextInputProps, "style" | "secureTextEntry" | "editable"> & {
  label: string;
  icon?: IconName;
  /** Masks the value and adds a show/hide toggle. */
  secure?: boolean;
  hint?: string;
  error?: string;
  disabled?: boolean;
  tone?: FieldTone;
  className?: string;
};

export function Input({
  label,
  icon,
  secure = false,
  hint,
  error,
  disabled = false,
  tone = "default",
  className,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const t = fieldTones[tone];
  const placeholderColor = useThemeColor(t.placeholder);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  return (
    <Field label={label} hint={hint} error={error} disabled={disabled} tone={tone} className={className}>
      <View
        className={cn(
          "h-12 flex-row items-center gap-3 rounded-md border px-4 native:corner-squircle web:transition-colors",
          t.field,
          fieldBorder(tone, { error, focused }),
        )}
      >
        {icon ? <Icon name={icon} tone={t.icon} /> : null}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          aria-invalid={!!error}
          editable={!disabled}
          secureTextEntry={secure && hidden}
          placeholderTextColor={placeholderColor}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={cn("h-full flex-1 font-inter text-body web:outline-none", t.input)}
          {...props}
        />
        {secure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
            hitSlop={12}
            disabled={disabled}
            onPress={() => setHidden((h) => !h)}
            className="active:opacity-60"
          >
            {/* Plan 67: reset password (the glass frame) plays the animated eye once when shown. */}
            {!hidden && tone === "glass" ? <EyeAnimation /> : <Icon name={hidden ? "eye-off" : "eye"} tone={t.icon} />}
          </Pressable>
        ) : null}
      </View>
    </Field>
  );
}
