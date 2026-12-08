import { useState } from "react";
import { TextInput, View, type TextInputProps } from "react-native";

import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";

import { Field, fieldBorder, fieldTones, type FieldTone } from "./Input";
import { Text } from "./Text";

export type TextareaProps = Omit<TextInputProps, "style" | "editable" | "multiline"> & {
  label: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  tone?: FieldTone;
  /** Shows "used / max" under the field when set together with `maxLength`. */
  showCount?: boolean;
  className?: string;
};

/** Multi-line text, e.g. a typed staff command or a visit note. Grows from 112px. */
export function Textarea({
  label,
  hint,
  error,
  disabled = false,
  tone = "default",
  showCount = false,
  maxLength,
  value,
  className,
  onFocus,
  onBlur,
  ...props
}: TextareaProps) {
  const t = fieldTones[tone];
  const placeholderColor = useThemeColor(t.placeholder);
  const [focused, setFocused] = useState(false);

  return (
    <Field label={label} hint={hint} error={error} disabled={disabled} tone={tone} className={className}>
      <View
        className={cn(
          "min-h-28 rounded-md border px-4 py-3 native:corner-squircle web:transition-colors",
          t.field,
          fieldBorder(tone, { error, focused }),
        )}
      >
        <TextInput
          multiline
          textAlignVertical="top"
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          aria-invalid={!!error}
          editable={!disabled}
          maxLength={maxLength}
          value={value}
          placeholderTextColor={placeholderColor}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={cn("min-h-22 flex-1 font-inter text-body web:outline-none", t.input)}
          {...props}
        />
      </View>
      {showCount && maxLength ? (
        <Text variant="caption" tone={t.hint} className="self-end">
          {`${value?.length ?? 0} / ${maxLength}`}
        </Text>
      ) : null}
    </Field>
  );
}
