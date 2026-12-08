import { useState } from "react";
import { View } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Button, Field, Input, Tabs, Text, Textarea, type FieldTone } from "@/shared/components/ui";

import type { Gender, PatientDetails } from "../../api/profile";
import { toRemoteError } from "@/shared/hooks/useRemoteData";
import {
  MAX_ADDRESS,
  mapServerErrors,
  toPatientDetails,
  validatePatientForm,
  type FieldErrors,
  type FieldKey,
  type PatientFormValues,
} from "../../lib/patient-form";
import { clinicNow } from "../../lib/clinic-time";
import { DateOfBirthField } from "./DateOfBirthField";
import { PhoneField } from "./PhoneField";

const genders: { label: string; value: Gender }[] = [
  { label: "Male", value: "male" },
  { label: "Female", value: "female" },
  { label: "Other", value: "other" },
];

export type PatientDetailsFormProps = {
  initial: PatientFormValues;
  submitLabel: string;
  /** Saves to the server. Throw (ApiError) to show the server's reason on the form. */
  onSubmit: (details: PatientDetails) => Promise<void>;
  secondaryAction?: { label: string; onPress: () => void };
  /** `light` keeps the form light whatever the theme (first-time setup after sign-up). */
  tone?: FieldTone;
};

/** One form for creating and editing the patient record (plan 28). */
export function PatientDetailsForm({ initial, submitLabel, onSubmit, secondaryAction, tone = "default" }: PatientDetailsFormProps) {
  const light = tone === "light";
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const errors = validatePatientForm(values, clinicNow(new Date()).date);
  const show = (key: FieldKey) => serverErrors[key] ?? (submitted || touched[key] ? errors[key] : undefined);
  const touch = (key: FieldKey) => () => setTouched((t) => ({ ...t, [key]: true }));
  const set = <K extends keyof PatientFormValues>(key: K, value: PatientFormValues[K], field: FieldKey) => {
    setValues((v) => ({ ...v, [key]: value }));
    setServerErrors((e) => ({ ...e, [field]: undefined }));
    setFormError(null);
  };

  const submit = async () => {
    setSubmitted(true);
    if (Object.keys(errors).length > 0) {
      setFormError("Check the highlighted fields.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSubmit(toPatientDetails(values));
    } catch (error) {
      if (error instanceof ApiError && error.code === "VALIDATION_ERROR" && error.details.length > 0) {
        setServerErrors(mapServerErrors(error.details));
        setFormError("The clinic couldn't accept some details. Check the highlighted fields.");
      } else {
        setFormError(toRemoteError(error).message);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="gap-6">
      <Input
        tone={tone}
        label="Full name"
        value={values.fullName}
        onChangeText={(v) => set("fullName", v, "fullName")}
        onBlur={touch("fullName")}
        error={show("fullName")}
        autoComplete="name"
        textContentType="name"
        maxLength={100}
        disabled={saving}
      />
      <PhoneField
        tone={tone}
        code={values.phoneCode}
        number={values.phoneNumber}
        onChangeCode={(v) => set("phoneCode", v, "phone")}
        onChangeNumber={(v) => set("phoneNumber", v, "phone")}
        onBlur={touch("phone")}
        error={show("phone")}
        disabled={saving}
      />
      <DateOfBirthField
        tone={tone}
        day={values.day}
        month={values.month}
        year={values.year}
        onChange={(part, v) => set(part, v, "dateOfBirth")}
        onBlur={touch("dateOfBirth")}
        error={show("dateOfBirth")}
        disabled={saving}
      />
      <Field label="Gender" error={show("gender")} disabled={saving} tone={tone}>
        <Tabs
          accessibilityLabel="Gender"
          tone={light ? "light" : "default"}
          value={values.gender}
          options={genders}
          onChange={(v) => {
            set("gender", v, "gender");
            setTouched((t) => ({ ...t, gender: true }));
          }}
        />
      </Field>
      <Input
        tone={tone}
        label="Email (optional)"
        value={values.email}
        onChangeText={(v) => set("email", v, "email")}
        onBlur={touch("email")}
        error={show("email")}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        maxLength={100}
        disabled={saving}
      />
      <Textarea
        tone={tone}
        label="Address (optional)"
        value={values.address}
        onChangeText={(v) => set("address", v, "address")}
        onBlur={touch("address")}
        error={show("address")}
        maxLength={MAX_ADDRESS}
        showCount
        autoComplete="street-address"
        disabled={saving}
      />

      {formError ? (
        <Text accessibilityLiveRegion="polite" variant="body-sm" tone={light ? "lightDanger" : "danger"}>
          {formError}
        </Text>
      ) : null}

      <View className="gap-3">
        <Button title={submitLabel} variant={light ? "light" : "primary"} loading={saving} onPress={() => void submit()} />
        {secondaryAction ? (
          <Button title={secondaryAction.label} variant={light ? "light-text" : "text"} disabled={saving} onPress={secondaryAction.onPress} />
        ) : null}
      </View>
    </View>
  );
}
