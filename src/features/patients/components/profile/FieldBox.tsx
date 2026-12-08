import { useState } from "react";
import { TextInput, View, type TextInputProps } from "react-native";

import { fieldBorder, fieldTones, type FieldTone } from "@/shared/components/ui";
import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";

/** One bordered text box styled like the Design System Input, for composite fields. */
export function FieldBox({
  error,
  className,
  inputClassName,
  onFocus,
  onBlur,
  tone = "default",
  ...props
}: Omit<TextInputProps, "style"> & { error?: boolean; tone?: FieldTone; className?: string; inputClassName?: string }) {
  const t = fieldTones[tone];
  const [focused, setFocused] = useState(false);
  const placeholder = useThemeColor(t.placeholder);
  return (
    <View
      className={cn(
        "h-12 justify-center rounded-md border px-4 native:corner-squircle web:transition-colors",
        t.field,
        fieldBorder(tone, { error: error ? "error" : undefined, focused }),
        className,
      )}
    >
      <TextInput
        placeholderTextColor={placeholder}
        aria-invalid={!!error}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        className={cn("h-full font-inter text-body web:outline-none", t.input, inputClassName)}
        {...props}
      />
    </View>
  );
}
