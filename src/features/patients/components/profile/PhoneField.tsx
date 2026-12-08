import { View } from "react-native";

import { Field, type FieldTone } from "@/shared/components/ui";

import { FieldBox } from "./FieldBox";

export type PhoneFieldProps = {
  code: string;
  number: string;
  onChangeCode: (value: string) => void;
  onChangeNumber: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  disabled?: boolean;
  tone?: FieldTone;
};

/** Country code + number. Joined to "+919812345678" for the server. */
export function PhoneField({ code, number, onChangeCode, onChangeNumber, onBlur, error, disabled, tone = "default" }: PhoneFieldProps) {
  return (
    <Field label="Phone" error={error} hint="Used by the clinic for visit reminders" disabled={disabled} tone={tone}>
      <View className="flex-row gap-2">
        <FieldBox
          accessibilityLabel="Country code"
          value={code}
          onChangeText={onChangeCode}
          onBlur={onBlur}
          keyboardType="phone-pad"
          autoComplete="tel-country-code"
          maxLength={4}
          editable={!disabled}
          error={!!error}
          tone={tone}
          className="w-20"
          inputClassName="text-center"
        />
        <FieldBox
          accessibilityLabel="Phone number"
          accessibilityHint={error}
          placeholder="98123 45678"
          value={number}
          onChangeText={onChangeNumber}
          onBlur={onBlur}
          keyboardType="phone-pad"
          autoComplete="tel-national"
          textContentType="telephoneNumber"
          maxLength={16}
          editable={!disabled}
          error={!!error}
          tone={tone}
          className="flex-1"
        />
      </View>
    </Field>
  );
}
