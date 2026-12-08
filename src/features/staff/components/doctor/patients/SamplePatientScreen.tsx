import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Avatar, Badge, Button, Card, EmptyState, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { layoutFor } from "../../../../patients/lib/layout";
import { useDoctorDemoState, sampleSelfDoctorId } from "../../../hooks/useDoctorDemo";
import { useNow } from "../../../hooks/useNow";
import { clinicDay } from "../../../lib/dashboard";
import { formatFullDate, splitVisits } from "../../../lib/doctor-patients";
import { ageLabel } from "../../../lib/patients";
import { doctorPaths } from "../../../paths";
import { LauncherPill } from "../../assistant/LauncherPill";
import { PageHeader } from "../../PageHeader";
import { SectionCard } from "../../SectionCard";
import { SampleRecordsSection } from "./PatientRecordsSection";
import { SampleVisitsBanner } from "../appointments/SampleVisitsBanner";
import { PatientAiSummary } from "./PatientAiSummary";
import { VisitRows } from "./VisitRows";

type SampleSummaryModule = typeof import("../../../demo/sample-patient-summary");

/** Demo mode only (plan 38d): one sample patient and their sample visits with the sample doctor. No phone numbers (decision 4).
 * Ask AI (39e follow-up): a clearly labelled sample summary built on the device from the sample visits — not AI, never
 * sent to the server. Its builder is loaded only behind the literal demo check, so production builds don't contain it. */
export function SamplePatientScreen({ id, askOnOpen = false }: { id: string; askOnOpen?: boolean }) {
  const [askAi, setAskAi] = useState(askOnOpen);
  useEffect(() => {
    if (askOnOpen) router.setParams({ ask: undefined });
  }, [askOnOpen]);
  const state = useDoctorDemoState();
  const now = useNow(30_000);
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const pad = cn("mx-auto w-full max-w-[880px] gap-6 pb-safe", phone ? "p-4" : "p-8");
  const patient = state?.patients.find((p) => p.id === id) ?? null;

  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") || !state || !patient) {
    return (
      <ScrollView contentContainerClassName={pad}>
        <EmptyState
          icon="users"
          title="Sample patient not found"
          description="Sample patients exist only in development demo mode."
          action={<Button title="All patients" size="md" onPress={() => router.replace(doctorPaths.patients)} />}
        />
      </ScrollView>
    );
  }

  const today = clinicDay(now).today;
  const visits = state.visits.filter((v) => v.patientId === id && v.doctorId === sampleSelfDoctorId(state));
  const { upcoming, previous } = splitVisits(visits, now);
  const open = (visitId: string) => router.push(doctorPaths.sampleVisit(visitId));
  const sampleSummary: SampleSummaryModule | null =
    __DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1"
      ? // eslint-disable-next-line @typescript-eslint/no-require-imports
        (require("../../../demo/sample-patient-summary") as SampleSummaryModule)
      : null;

  return (
    <ScrollView className="flex-1" contentContainerClassName={pad}>
      <PageHeader
        title={patient.fullName}
        actions={
          <>
            {/* Phones stack header actions with no gap (PageHeader); space the pill here only. */}
            <View className={phone ? "mb-2" : undefined}>
              <LauncherPill open={askAi} compact={false} accessibilityLabel={`Ask AI about ${patient.fullName}`} onPress={() => setAskAi((v) => !v)} />
            </View>
            <Button title="All patients" variant="text" size="md" onPress={() => router.push(doctorPaths.patients)} />
          </>
        }
      />
      <SampleVisitsBanner />
      {askAi && sampleSummary ? (
        <PatientAiSummary
          key={patient.id}
          patientId={patient.id}
          onClose={() => setAskAi(false)}
          title={sampleSummary.SAMPLE_SUMMARY_TITLE}
          subtitle={sampleSummary.SAMPLE_SUMMARY_SUBTITLE}
          load={async () => sampleSummary.buildSamplePatientSummary(visits, today, new Date())}
        />
      ) : null}
      <Card tone="outline" padding="lg" className="gap-4">
        <View className="flex-row items-center gap-3">
          <Avatar name={patient.fullName} seed={patient.id} size="md" />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="label" numberOfLines={2}>
              {patient.fullName}
            </Text>
            <Text variant="caption">{ageLabel(patient.dateOfBirth, today)}</Text>
          </View>
          <Badge label="Sample" tone="neutral" />
        </View>
        <View className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
          <Row label="Date of birth" value={formatFullDate(patient.dateOfBirth)} />
          <Row label="Phone" value="Not included in sample data" />
        </View>
      </Card>
      <SectionCard title="Upcoming sample visits">
        {upcoming.length === 0 ? (
          <Text variant="body-sm" tone="secondary" className="p-5">
            No upcoming sample visits.
          </Text>
        ) : (
          <VisitRows rows={upcoming} today={today} onOpen={open} sample />
        )}
      </SectionCard>
      <SectionCard title="Previous sample visits" subtitle="Newest first">
        {previous.length === 0 ? (
          <Text variant="body-sm" tone="secondary" className="p-5">
            No previous sample visits.
          </Text>
        ) : (
          <VisitRows rows={previous} today={today} onOpen={open} sample />
        )}
      </SectionCard>
      <SampleRecordsSection />
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-3">
      <Text variant="body-sm" tone="secondary">
        {label}
      </Text>
      <Text variant="body-sm" className="min-w-0 flex-1 text-right font-inter-medium">
        {value}
      </Text>
    </View>
  );
}
