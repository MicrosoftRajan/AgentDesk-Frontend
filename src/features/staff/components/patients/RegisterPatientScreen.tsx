import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Button, Card, keyboardScroll, Text, useToast } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { PatientDetailsForm } from "../../../patients/components/profile/PatientDetailsForm";
import { layoutFor } from "../../../patients/lib/layout";
import { initialValues, valuesFromPatient } from "../../../patients/lib/patient-form";
import { toRemoteError } from "@/shared/hooks/useRemoteData";
import { searchPatients } from "../../api/appointments";
import { registerPatient, type PatientDetails } from "../../api/patients";
import type { PatientSummary } from "../../api/types";
import { samePhone } from "../../lib/patients";
import type { FrontDeskRole } from "../../nav";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";

const BLANK = initialValues({ fullName: "", email: "", phone: null });

/**
 * Registers a patient at the desk (plan 35c), using the Patient app's form and validation. Before
 * saving, the server is searched for the same phone number; matches are shown so staff can open
 * the existing record instead of creating a duplicate. The server has no duplicate rule of its own.
 */
export function RegisterPatientScreen({ role }: { role: FrontDeskRole }) {
  const toast = useToast();
  const phoneLayout = layoutFor(useWindowDimensions().width).nav === "tabs";
  const [pending, setPending] = useState<{ details: PatientDetails; matches: PatientSummary[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // What was typed, so "Edit details" reopens the form with it instead of a blank one.
  const [draft, setDraft] = useState<PatientDetails | null>(null);

  const save = async (details: PatientDetails) => {
    const patient = await registerPatient(details);
    toast({ message: "Patient registered", tone: "success" });
    router.replace(staffPaths.patient(role, patient.id));
  };

  return (
    <ScrollView
      className="flex-1"
      {...keyboardScroll}
      contentContainerClassName={cn("mx-auto w-full max-w-[760px] gap-6 pb-safe", phoneLayout ? "p-4" : "p-8")}
      keyboardShouldPersistTaps="handled"
    >
      <PageHeader title="Register patient" description="For patients registered at the desk. They can still sign up for the app later." />

      {pending ? (
        <Card tone="outline" padding="lg" className="gap-4" accessibilityRole="alert">
          <Text variant="label">Possible duplicate</Text>
          <Text variant="body-sm" tone="secondary">
            {pending.matches.length === 1 ? "A patient with this phone number already exists:" : "Patients with this phone number already exist:"}
          </Text>
          {pending.matches.map((m) => (
            <View key={m.id} className="flex-row items-center gap-3">
              <Text variant="body-sm" numberOfLines={1} className="min-w-0 flex-1 font-inter-medium">
                {m.fullName}
              </Text>
              <Button title="Open" variant="outline" size="sm" onPress={() => router.push(staffPaths.patient(role, m.id))} />
            </View>
          ))}
          {error ? (
            <Text variant="body-sm" tone="danger" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            <Button
              title="Register anyway"
              size="md"
              loading={saving}
              onPress={() => {
                setSaving(true);
                setError(null);
                save(pending.details)
                  .catch((e: unknown) => setError(toRemoteError(e).message))
                  .finally(() => setSaving(false));
              }}
            />
            <Button title="Edit details" variant="text" size="md" disabled={saving} onPress={() => {
                setDraft(pending.details);
                setError(null);
                setPending(null);
              }}
            />
          </View>
        </Card>
      ) : (
        <Card tone="outline" padding="lg">
          <PatientDetailsForm
            initial={draft ? valuesFromPatient(draft) : BLANK}
            submitLabel="Register patient"
            secondaryAction={{ label: "Cancel", onPress: () => router.replace(staffPaths.patients(role)) }}
            onSubmit={async (details) => {
              // Duplicate check: the search matches phone prefixes, so keep exact matches only.
              const found = await searchPatients(details.phone, 10);
              const matches = samePhone(found.patients, details.phone);
              if (matches.length > 0) {
                setPending({ details, matches });
                return;
              }
              await save(details);
            }}
          />
        </Card>
      )}
    </ScrollView>
  );
}
