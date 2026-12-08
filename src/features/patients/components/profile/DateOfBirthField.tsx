import { View } from "react-native";

import { Field, Text, type FieldTone } from "@/shared/components/ui";

import { FieldBox } from "./FieldBox";

export type DateOfBirthFieldProps = {
  day: string;
  month: string;
  year: string;
  onChange: (part: "day" | "month" | "year", value: string) => void;
  onBlur?: () => void;
  error?: string;
  disabled?: boolean;
  tone?: FieldTone;
  /* Plan 49c reuses these fields for a record's date. */
  label?: string;
};

const digits = (v: string) => v.replace(/\D/g, "");

/** Day / Month / Year number fields: works the same on web, iOS, and Android with no picker library. */
export function DateOfBirthField({ day, month, year, onChange, onBlur, error, disabled, tone = "default", label = "Date of birth" }: DateOfBirthFieldProps) {
  const parts = [
    { key: "day", label: "Day", placeholder: "DD", value: day, max: 2, width: "w-18" },
    { key: "month", label: "Month", placeholder: "MM", value: month, max: 2, width: "w-18" },
    { key: "year", label: "Year", placeholder: "YYYY", value: year, max: 4, width: "w-24" },
  ] as const;

  return (
    <Field label={label} error={error} disabled={disabled} tone={tone}>
      <View className="flex-row gap-2">
        {parts.map((p) => (
          <View key={p.key} className="gap-1">
            <FieldBox
              accessibilityLabel={`Birth ${p.label.toLowerCase()}`}
              accessibilityHint={error}
              placeholder={p.placeholder}
              value={p.value}
              onChangeText={(v) => onChange(p.key, digits(v))}
              onBlur={onBlur}
              keyboardType="number-pad"
              autoComplete={p.key === "day" ? "birthdate-day" : p.key === "month" ? "birthdate-month" : "birthdate-year"}
              maxLength={p.max}
              editable={!disabled}
              error={!!error}
              tone={tone}
              className={p.width}
              inputClassName="text-center"
            />
            <Text variant="caption" tone={tone === "light" ? "lightMuted" : undefined} className="text-center">
              {p.label}
            </Text>
          </View>
        ))}
      </View>
    </Field>
  );
}
