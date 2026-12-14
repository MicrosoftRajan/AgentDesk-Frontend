import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { Avatar, Badge, Button, EmptyState, Icon, Tabs, Text, type BadgeTone } from "@/shared/components/ui";

import { SectionError } from "@/features/patients/components/dashboard/SectionError";
import { DemoClinicBanner } from "@/features/patients/components/SampleDataBanner";
import { VisitListSkeleton } from "@/features/patients/components/skeletons/PatientSkeletons";
import { clinicNow, formatVisit } from "@/features/patients/lib/clinic-time";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";

import type { AppointmentStatus, AppointmentView } from "../api/appointments";
import { useMyVisits } from "../hooks/useAppointments";
import { STATUS_LABEL, type VisitTab } from "../lib/booking";

const TONE: Record<AppointmentStatus, BadgeTone> = {
  scheduled: "accent",
  in_consultation: "info",
  completed: "success",
  cancelled: "danger",
  no_show: "warning",
  rescheduled: "info",
};

const tabs: { label: string; value: VisitTab }[] = [
  { label: "Upcoming", value: "upcoming" },
  { label: "Past", value: "past" },
];

export function MyVisitsScreen() {
  const pull = usePullToRefresh();
  const [tab, setTab] = useState<VisitTab>("upcoming");
  const visits = useMyVisits(tab);
  const today = clinicNow(new Date()).date;

  return (
    <ScrollView className="flex-1" refreshControl={pull} contentContainerClassName="mx-auto w-full max-w-[760px] gap-6 px-5 py-8">
      <View className="flex-row items-center justify-between gap-4">
        <Text variant="h3" accessibilityRole="header">
          My visits
        </Text>
        <Button title="Book a visit" size="sm" onPress={() => router.push({ pathname: "/patient/doctors", params: { intent: "book" } })} />
      </View>
      <DemoClinicBanner />
      <Tabs accessibilityLabel="Visits" value={tab} options={tabs} onChange={setTab} />

      {visits.status === "loading" ? (
        <VisitListSkeleton />
      ) : visits.status === "error" && visits.error ? (
        <SectionError error={visits.error} onRetry={visits.reload} />
      ) : visits.items.length === 0 ? (
        <View className="rounded-xl border border-border native:corner-squircle">
          <EmptyState
            icon={tab === "upcoming" ? "appointment" : "history"}
            title={tab === "upcoming" ? "No upcoming visits" : "No past visits"}
            description={tab === "upcoming" ? "Book your next visit whenever you're ready." : "Visits you've had or cancelled will show here."}
            action={
              tab === "upcoming" ? (
                <Button title="Book a visit" size="md" onPress={() => router.push({ pathname: "/patient/doctors", params: { intent: "book" } })} />
              ) : undefined
            }
          />
        </View>
      ) : (
        <View className="gap-3">
          <View className="overflow-hidden rounded-xl border border-border bg-surface native:corner-squircle">
            {visits.items.map((v, i) => (
              <VisitRow key={v.id} visit={v} today={today} first={i === 0} />
            ))}
          </View>
          {visits.hasMore ? (
            <Button title="Load more" variant="secondary" loading={visits.loadingMore} onPress={visits.loadMore} />
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

function VisitRow({ visit, today, first }: { visit: AppointmentView; today: string; first: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${visit.doctor.fullName}, ${formatVisit(visit.date, visit.startTime, today)}, ${STATUS_LABEL[visit.status]}`}
      onPress={() => router.push({ pathname: "/patient/appointments/[id]", params: { id: visit.id } })}
      className={`flex-row items-center gap-3 p-4 web:transition-colors web:hover:bg-canvas-subtle active:bg-canvas-subtle ${first ? "" : "border-t border-border"}`}
    >
      <Avatar name={visit.doctor.fullName} size="sm" />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="label" className="font-inter-semibold" numberOfLines={1}>
          {visit.doctor.fullName}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {`${visit.doctor.specialization} · ${formatVisit(visit.date, visit.startTime, today)}`}
        </Text>
      </View>
      <Badge label={STATUS_LABEL[visit.status]} tone={TONE[visit.status]} />
      <Icon name="chevron-right" size="sm" tone="tertiary" />
    </Pressable>
  );
}
