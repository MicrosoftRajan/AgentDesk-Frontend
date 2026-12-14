import { router } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Button, Card, Input, keyboardScroll, Select, Text, useToast } from "@/shared/components/ui";
import { toRemoteError } from "@/shared/hooks/useRemoteData";
import { cn } from "@/shared/lib/cn";

import { layoutFor } from "../../../patients/lib/layout";
import { addStaffMember } from "../../api/staff";
import {
  BLANK_STAFF_FORM,
  STAFF_ROLE_OPTIONS,
  fieldForPath,
  staffErrorMessage,
  toCreateBody,
  validateStaffForm,
  type StaffFormErrors,
  type StaffFormValues,
} from "../../lib/team";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";

/**
 * Add a staff member (plan 40), admin only. The admin never sets a password: the server creates
 * the account and emails the person a set-password link that works for 72 hours. A doctor also
 * gets a doctor record; weekly working hours come in a later plan, so they have no free times yet.
 */
export function AddStaffScreen() {
  const toast = useToast();
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const [values, setValues] = useState<StaffFormValues>(BLANK_STAFF_FORM);
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<StaffFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  const errors = { ...(tried ? validateStaffForm(values) : {}), ...serverErrors };
  const set = (field: keyof StaffFormValues) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setServerErrors((e) => ({ ...e, [field]: undefined }));
  };

  async function submit() {
    if (inFlight.current) return;
    setTried(true);
    setMessage(null);
    if (Object.values(validateStaffForm(values)).some(Boolean)) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const member = await addStaffMember(toCreateBody(values));
      toast({ message: `Invitation sent to ${member.email}`, tone: "success" });
      router.replace(staffPaths.teamMember(member.id));
    } catch (error) {
      if (error instanceof ApiError && error.code === "EMAIL_TAKEN") setServerErrors({ email: staffErrorMessage(error.code, error.message) });
      else if (error instanceof ApiError && error.code === "PHONE_TAKEN") setServerErrors({ phone: staffErrorMessage(error.code, error.message) });
      else if (error instanceof ApiError && error.code === "VALIDATION_ERROR" && error.details.length > 0) {
        const next: StaffFormErrors = {};
        for (const d of error.details) {
          const field = fieldForPath(d.path);
          if (field) next[field] = d.message ?? "Check this field";
        }
        setServerErrors(next);
        if (Object.keys(next).length === 0) setMessage(error.message);
      } else if (error instanceof ApiError) setMessage(staffErrorMessage(error.code, error.message));
      else setMessage(toRemoteError(error).message);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  const doctor = values.role === "doctor";

  return (
    <ScrollView
      className="flex-1"
      {...keyboardScroll}
      contentContainerClassName={cn("mx-auto w-full max-w-[760px] gap-6 pb-safe", phone ? "p-4" : "p-8")}
      keyboardShouldPersistTaps="handled"
    >
      <PageHeader title="Add staff" description="They'll get an email to set their own password. The link works for 72 hours." />

      <Card tone="outline" padding="lg" className="gap-4">
        <Input label="Full name" placeholder="e.g. Neha Sharma" value={values.fullName} onChangeText={set("fullName")} error={errors.fullName} autoComplete="off" disabled={saving} />
        <Input
          label="Work email"
          icon="mail"
          placeholder="name@clinic.com"
          value={values.email}
          onChangeText={set("email")}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          disabled={saving}
        />
        <Input
          label="Phone (optional)"
          icon="phone"
          placeholder="+919812345678"
          value={values.phone}
          onChangeText={set("phone")}
          error={errors.phone}
          keyboardType="phone-pad"
          autoComplete="off"
          disabled={saving}
        />
        <Select
          label="Role"
          placeholder="Choose a role"
          value={values.role}
          options={STAFF_ROLE_OPTIONS}
          onChange={(role) => {
            setValues((v) => ({ ...v, role }));
            setServerErrors({});
          }}
          error={errors.role}
          hint={values.role === "admin" ? "Admins can manage staff, doctors and approvals." : undefined}
          disabled={saving}
        />

        {doctor ? (
          <View className="gap-4 border-t border-border pt-4">
            <Text variant="label">Doctor details</Text>
            <Input label="Specialization" placeholder="e.g. Dermatology" value={values.specialization} onChangeText={set("specialization")} error={errors.specialization} disabled={saving} />
            <Input label="Qualification" placeholder="e.g. MBBS, MD" value={values.qualification} onChangeText={set("qualification")} error={errors.qualification} disabled={saving} />
            <View className={cn("gap-4", !phone && "flex-row")}>
              <View className="min-w-0 flex-1">
                <Input label="Experience (years)" placeholder="e.g. 8" value={values.experienceYears} onChangeText={set("experienceYears")} error={errors.experienceYears} keyboardType="number-pad" disabled={saving} />
              </View>
              <View className="min-w-0 flex-1">
                <Input label="Consultation fee (₹)" placeholder="e.g. 500" value={values.consultationFee} onChangeText={set("consultationFee")} error={errors.consultationFee} keyboardType="decimal-pad" disabled={saving} />
              </View>
            </View>
            <Text variant="caption" tone="secondary">
              Working hours can&apos;t be set in the app yet, so a new doctor has no free times until they are added.
            </Text>
          </View>
        ) : null}

        {message ? (
          <Text variant="body-sm" tone="danger" accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}

        <View className="flex-row flex-wrap gap-2 pt-2">
          <Button title="Send invitation" size="md" loading={saving} disabled={saving} onPress={() => void submit()} />
          <Button title="Cancel" variant="text" size="md" disabled={saving} onPress={() => router.replace(staffPaths.team)} />
        </View>
      </Card>
    </ScrollView>
  );
}
