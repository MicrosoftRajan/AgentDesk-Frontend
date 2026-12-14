import { ScrollView, View } from "react-native";

import { EmptyState, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { PrescriptionListSkeleton } from "../skeletons/PatientSkeletons";

import { SectionError } from "../dashboard/SectionError";
import { useMyPrescriptions } from "../../hooks/usePrescriptions";
import { clinicNow } from "../../lib/clinic-time";
import { PrescriptionCard } from "./PrescriptionCard";

/* The patient's prescriptions (plan 48d): real data from the server, own visits only, newest visit
first, and only what a doctor explicitly saved. Updates live when the doctor saves. Nothing is
stored on the device. Same frame as the Notifications screen. */

export function PrescriptionsScreen() {
  const pull = usePullToRefresh();
  const list = useMyPrescriptions();
  const today = clinicNow(new Date()).date;

  return (
    <ScrollView className="flex-1" refreshControl={pull} contentContainerClassName="mx-auto w-full max-w-[760px] gap-6 px-5 py-8">
      <Text variant="h3" accessibilityRole="header">
        Prescriptions
      </Text>

      {list.status === "loading" ? (
        <PrescriptionListSkeleton />
      ) : list.status === "error" ? (
        <SectionError error={list.error} onRetry={list.reload} />
      ) : list.data.prescriptions.length === 0 ? (
        <View className="rounded-xl border border-border native:corner-squircle">
          <EmptyState icon="prescription" title="No prescriptions yet" description="Medicines your doctor saves at a visit appear here." />
        </View>
      ) : (
        <View className="gap-3">
          {list.data.prescriptions.map((p) => (
            <PrescriptionCard key={p.appointmentId} prescription={p} today={today} />
          ))}
          {list.data.pagination.total > list.data.prescriptions.length ? (
            <Text variant="caption" className="text-center">
              Showing the latest {list.data.prescriptions.length} of {list.data.pagination.total}.
            </Text>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}
