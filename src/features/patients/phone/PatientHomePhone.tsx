/* PARKED (plan 72, 2026-12-14): plan 69 is paused and phones show the v1.0 Overview. Nothing renders
this file; it is kept so plan 69 can resume. */
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { CancelAppointmentDialog } from "@/features/appointments/components/CancelAppointmentDialog";
import type { AuthUser } from "@/shared/api/auth";
import { SoonBadge } from "@/shared/components/shell/SoonBadge";
import {
  ActionTile,
  DoctorPhoto,
  PhoneCard,
  PhoneGradient,
  PhoneIcon,
  PhoneSectionHeader,
  PhoneText as Text,
  SearchPill,
} from "@/shared/components/phone";
import { Badge, Button, EmptyState, Icon, keyboardScroll, SkeletonGroup } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import type { Remote } from "@/shared/hooks/useRemoteData";
import type { IconName } from "@/shared/icons/paths";

import type { AppointmentView, DoctorView } from "../api/types";
import { DemoBadge } from "../components/DemoBadge";
import { RecentActivityList } from "../components/dashboard/RecentActivityList";
import { SectionError } from "../components/dashboard/SectionError";
import { DoctorCardSkeleton, UpcomingCardSkeleton } from "../components/skeletons/PatientSkeletons";
import { usePatientAiOpen } from "@/features/patients/assistant/status";
import { useClinicDoctors, useRecentActivity, useUpcomingAppointment } from "../hooks/useDashboardData";
import { clinicNow, formatLongDate, formatTime, formatVisit, greeting } from "../lib/clinic-time";
import { firstName, formatFee } from "../lib/layout";

/* Plan 69 phase 1: the patient home on native phones. Same hooks, data and destinations as the v1.0
PatientOverview (which the website and native tablets keep); only the presentation is new. */

const go = {
  search: (q: string) => router.push(q ? { pathname: "/patient/doctors", params: { q } } : "/patient/doctors"),
  findDoctors: () => router.push("/patient/doctors"),
  book: () => router.push({ pathname: "/patient/doctors", params: { intent: "book" } }),
  visits: () => router.push("/patient/appointments"),
  appointment: (id: string, action?: "reschedule") =>
    router.push({ pathname: "/patient/appointments/[id]", params: action ? { id, action } : { id } }),
  doctor: (id: string, intent?: "book") =>
    router.push({ pathname: "/patient/doctors/[id]", params: intent ? { id, intent } : { id } }),
  records: () => router.push("/patient/records"),
  prescriptions: () => router.push("/patient/prescriptions"),
  payments: () => router.push("/patient/payments"),
  assistant: () => router.push("/patient/assistant"),
};

const tiles: { label: string; icon: IconName; onPress: () => void }[] = [
  { label: "Book", icon: "calendar-plus", onPress: go.book },
  { label: "My Visits", icon: "calendar-check", onPress: go.visits },
  { label: "Doctors", icon: "doctor", onPress: go.findDoctors },
  { label: "Records", icon: "records", onPress: go.records },
];

/* Alignment grid (phones): 20 px screen edges, 16 px card padding, 40 px icon circles, 12 px gaps
between an icon and its text, and every icon in an exact square (PhoneIcon) beside padding-free
text (PhoneText), so icons and text share one centre line. */

export function PatientHomePhone({ user }: { user: AuthUser }) {
  const pull = usePullToRefresh();
  const now = new Date();
  const today = clinicNow(now).date;

  const upcoming = useUpcomingAppointment();
  const activity = useRecentActivity();
  const doctors = useClinicDoctors();
  // Plan 70g: "Soon" goes only while the live patient assistant is open.
  const aiLive = usePatientAiOpen();
  const [cancelling, setCancelling] = useState<AppointmentView | null>(null);

  // The appointment carries no photo; use the doctor's from the clinic list when it is there.
  const photoOf = (doctorId: string) =>
    doctors.status === "ready" ? (doctors.data.find((d) => d.id === doctorId)?.avatarUrl ?? null) : null;

  return (
    <>
      <ScrollView className="flex-1" {...keyboardScroll} refreshControl={pull} contentContainerClassName="pb-10">
        {/* Hero: continues the header's soft accent into the canvas. */}
        <View className="gap-5 px-5 pb-6 pt-3">
          <PhoneGradient tone="soft" />
          <View className="gap-1">
            <Text variant="caption">{formatLongDate(today)}</Text>
            <Text variant="body" tone="secondary">{`${greeting(now)},`}</Text>
            <Text variant="h1" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {firstName(user.fullName)}
            </Text>
          </View>
          <SearchPill
            placeholder="Search doctors or specialities"
            accessibilityLabel="Search doctors"
            onSubmit={go.search}
          />
          <View className="gap-2">
            <DemoBadge />
            <NextVisit upcoming={upcoming} today={today} photoOf={photoOf} onCancel={setCancelling} />
          </View>
        </View>

        <View className="gap-6 px-5">
          <View className="flex-row gap-3">
            {tiles.map((t) => (
              <ActionTile key={t.label} {...t} />
            ))}
          </View>

          <View>
            <PhoneSectionHeader title="Your health" />
            <PhoneCard className="overflow-hidden">
              <ListRow icon="prescription" label="Prescriptions" hint="Medicines from your visits" onPress={go.prescriptions} />
              <View className="ml-17 h-px bg-border" />
              <ListRow icon="payment" label="Payments" hint="Receipts and dues" soon onPress={go.payments} />
            </PhoneCard>
          </View>

          <DoctorsCarousel doctors={doctors} />

          <PhoneCard className="overflow-hidden">
            <ListRow
              icon="ai"
              label="AgentDesk AI"
              hint="Ask about your visits and the clinic"
              soon={!aiLive}
              onPress={go.assistant}
            />
          </PhoneCard>

          <View className="gap-2">
            <DemoBadge />
            <RecentActivityList activity={activity} today={today} onOpen={(item) => go.appointment(item.appointmentId)} />
          </View>
        </View>
      </ScrollView>

      <CancelAppointmentDialog
        appointment={cancelling}
        today={today}
        onClose={() => setCancelling(null)}
        onCancelled={() => {
          upcoming.reload();
          activity.reload();
        }}
      />
    </>
  );
}

/** The next scheduled visit as the filled hero card, or an empty card with Book. */
function NextVisit({
  upcoming,
  today,
  photoOf,
  onCancel,
}: {
  upcoming: Remote<AppointmentView | null>;
  today: string;
  photoOf: (doctorId: string) => string | null;
  onCancel: (a: AppointmentView) => void;
}) {
  if (upcoming.status === "loading") return <UpcomingCardSkeleton compact />;
  if (upcoming.status === "error") return <SectionError error={upcoming.error} onRetry={upcoming.reload} />;
  const a = upcoming.data;
  if (a === null) {
    return (
      <PhoneCard>
        <EmptyState
          icon="appointment"
          title="No upcoming appointments"
          description="Book your next visit whenever you're ready."
          action={<Button title="Book Appointment" size="md" onPress={go.book} />}
        />
      </PhoneCard>
    );
  }

  return (
    <View className="overflow-hidden rounded-2xl native:corner-squircle">
      <PhoneGradient tone="hero" />
      <View className="gap-4 p-4">
        {/* Doctor: text block and photo centred on one line. */}
        <View className="flex-row items-center gap-3">
          <View className="min-w-0 flex-1 gap-1">
            <Text variant="caption" tone="onAccent" numberOfLines={1} className="opacity-80">
              Your appointment
            </Text>
            <Text variant="h3" tone="onAccent" numberOfLines={2}>
              {a.doctor.fullName}
            </Text>
            <Text variant="body-sm" tone="onAccent" numberOfLines={1} className="opacity-80">
              {a.doctor.specialization}
            </Text>
          </View>
          <DoctorPhoto name={a.doctor.fullName} src={photoOf(a.doctor.id)} seed={a.doctor.id} size={72} className="border-2 border-on-accent/40" />
        </View>

        {/* When: two rows with the same icon column. */}
        <View className="gap-3 rounded-xl bg-on-accent/15 p-3 native:corner-squircle">
          <View className="flex-row items-center gap-3">
            <PhoneIcon name="calendar" tone="onAccent" size="sm" />
            <Text variant="label" tone="onAccent" numberOfLines={1} className="flex-1">
              {formatVisit(a.date, a.startTime, today)}
            </Text>
            <Badge label="Scheduled" tone="accent" />
          </View>
          <View className="flex-row items-center gap-3">
            <PhoneIcon name="clock" tone="onAccent" size="sm" />
            <Text variant="body-sm" tone="onAccent" numberOfLines={1} className="flex-1 opacity-90">
              {`${formatTime(a.startTime)} – ${formatTime(a.endTime)} · India time`}
            </Text>
          </View>
        </View>

        {/* Actions: the main one full width, then two equal ones, so no label is squeezed on small phones. */}
        <View className="gap-2">
          <Pressable
            accessibilityRole="button"
            onPress={() => go.appointment(a.id)}
            className="h-11 items-center justify-center rounded-full bg-on-accent active:opacity-80"
          >
            <Text variant="button" tone="accent" numberOfLines={1}>
              View details
            </Text>
          </Pressable>
          <View className="flex-row gap-2">
            <OnAccentButton title="Reschedule" onPress={() => go.appointment(a.id, "reschedule")} />
            <OnAccentButton title="Cancel" onPress={() => onCancel(a)} />
          </View>
        </View>
      </View>
    </View>
  );
}

function OnAccentButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="h-11 flex-1 items-center justify-center rounded-full border border-on-accent/40 active:bg-on-accent/15"
    >
      <Text variant="label" tone="onAccent" numberOfLines={1} className="font-inter-semibold">
        {title}
      </Text>
    </Pressable>
  );
}

/** One list row: 40 px icon circle, label (+ Soon) over a hint, chevron; all on one centre line. */
function ListRow({ icon, label, hint, soon, onPress }: { icon: IconName; label: string; hint: string; soon?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={soon ? `${label}, coming soon` : label}
      onPress={onPress}
      className="min-h-18 flex-row items-center gap-3 p-4 active:bg-surface-secondary"
    >
      <View className="size-10 items-center justify-center rounded-full bg-accent-soft">
        {icon === "ai" ? <Icon name="ai" /> : <PhoneIcon name={icon} tone="accent" />}
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <Text variant="label" numberOfLines={1} className="shrink font-inter-semibold">
            {label}
          </Text>
          {soon ? <SoonBadge /> : null}
        </View>
        <Text variant="caption" numberOfLines={1}>
          {hint}
        </Text>
      </View>
      <PhoneIcon name="chevron-right" tone="tertiary" size="sm" />
    </Pressable>
  );
}

function DoctorsCarousel({ doctors }: { doctors: Remote<DoctorView[]> }) {
  return (
    <View>
      <PhoneSectionHeader title="Doctors" action={{ label: "See all", onPress: go.findDoctors }} />
      {doctors.status === "loading" ? (
        <SkeletonGroup label="Loading doctors">
          <View className="flex-row gap-3">
            <DoctorCardSkeleton className="w-68" />
            <DoctorCardSkeleton className="w-68" />
          </View>
        </SkeletonGroup>
      ) : doctors.status === "error" ? (
        <SectionError error={doctors.error} onRetry={doctors.reload} />
      ) : doctors.data.length === 0 ? (
        <PhoneCard>
          <EmptyState
            icon="doctor"
            title="No doctors listed yet"
            description="When the clinic adds its doctors, you'll be able to explore them here."
          />
        </PhoneCard>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5" contentContainerClassName="gap-3 px-5 py-1">
          {doctors.data.slice(0, 6).map((d) => (
            <PhoneCard
              key={d.id}
              onPress={() => go.doctor(d.id)}
              accessibilityLabel={`View profile of ${d.fullName}`}
              className="w-68 flex-row items-center gap-3 p-4"
            >
              <DoctorPhoto name={d.fullName} src={d.avatarUrl} seed={d.id} size={48} />
              <View className="min-w-0 flex-1 gap-0.5">
                <Text variant="label" className="font-inter-semibold" numberOfLines={1}>
                  {d.fullName}
                </Text>
                <Text variant="caption" numberOfLines={1}>
                  {d.specialization}
                </Text>
                <Text variant="caption" tone="default" numberOfLines={1} className="font-inter-semibold">
                  {formatFee(d.consultationFee)}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Book an appointment with ${d.fullName}`}
                onPress={() => go.doctor(d.id, "book")}
                className="size-10 items-center justify-center rounded-full bg-accent-soft active:opacity-75"
                hitSlop={2}
              >
                <PhoneIcon name="calendar-plus" tone="accent" />
              </Pressable>
            </PhoneCard>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
