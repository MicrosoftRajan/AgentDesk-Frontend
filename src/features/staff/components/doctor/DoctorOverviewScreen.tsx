import { router } from "expo-router";
import { ScrollView, View, useWindowDimensions } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { Avatar, Badge, EmptyState, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";

import { formatLongDate } from "../../../patients/lib/clinic-time";
import { BREAKPOINTS, formatFee, layoutFor } from "../../../patients/lib/layout";
import type { OwnDoctor } from "../../api/doctor";
import { useDoctorDashboard } from "../../hooks/useDoctorDashboard";
import type { Section } from "../../hooks/useSections";
import { clinicDay } from "../../lib/dashboard";
import { completedToday } from "../../lib/doctor-dashboard";
import { doctorPaths } from "../../paths";
import { DashboardGreeting, NextAppointmentSection, pendingStat, statOf, StatusSplitSection, TodayScheduleSection } from "../DashboardSections";
import { SectionBody, SectionCard } from "../SectionCard";
import { DetailLinesSkeleton } from "../skeletons/ListRowsSkeleton";
import { SampleOverviewCards } from "./SampleOverviewCards";
import { StatCard } from "../StatCard";
import { StatGrid } from "../StaffDashboardScreen";

/* The Doctor overview (plan 38b). Real API only: today's visits, scheduled visits from tomorrow,
and the doctor's own profile, all scoped to this doctor by the server. Each section loads, fails
and retries on its own. "Upcoming" = scheduled visits that haven't started, in clinic time
(Asia/Kolkata), never called "Pending" (plan 38, decision 6). Plan 38f adds a sample
notifications card in development demo mode only, labelled Sample, below the real ones (39-fix
removed the AI request cards: doctors have no approval queue).
Rows and the next-appointment card open the doctor's read-only appointment screen (38c). */

export function DoctorOverviewScreen({ user }: { user: AuthUser }) {
  const pull = usePullToRefresh();
  const { width } = useWindowDimensions();
  const layout = layoutFor(width);
  const phone = layout.nav === "tabs";
  const wide = width >= BREAKPOINTS.desktop;
  const { sections, now, day } = useDoctorDashboard();
  const { today, later, profile } = sections;
  const time = clinicDay(now).time;
  const open = (id: string) => router.push(doctorPaths.appointment(id));

  const stats = [
    <StatCard key="today" label="Today's appointments" icon="appointment" stat={statOf(today, (d) => d.total)} />,
    <StatCard key="completed" label="Completed today" icon="calendar-check" stat={statOf(today, completedToday)} />,
    <StatCard key="upcoming" label="Upcoming" icon="clock" hint="Scheduled, not started yet" stat={pendingStat(today, later, now)} />,
  ];

  const main = (
    <>
      <NextAppointmentSection today={today} later={later} now={now} day={day} showDoctor={false} onOpen={open} />
      <TodayScheduleSection section={today} wide={wide} showDoctor={false} onOpen={open} />
    </>
  );
  const side = (
    <>
      <DoctorProfileSection section={profile} user={user} />
      <StatusSplitSection section={today} />
      <SampleOverviewCards now={now} />
    </>
  );

  return (
    <ScrollView
      className="flex-1"
      refreshControl={pull}
      contentContainerClassName={cn("mx-auto w-full max-w-[1280px] gap-6 pb-safe", phone ? "p-4" : "p-8")}
    >
      <DashboardGreeting name={user.fullName} now={now} roleLine={`${formatLongDate(day)} · ${time} clinic time · Doctor`} />
      <StatGrid columns={phone ? 2 : stats.length}>{stats}</StatGrid>
      {layout.columns === 2 ? (
        <View className="flex-row items-start gap-6">
          <View className="min-w-0 flex-[2] gap-6">{main}</View>
          <View className="min-w-0 flex-1 gap-6">{side}</View>
        </View>
      ) : (
        <View className="gap-6">
          {main}
          {side}
        </View>
      )}
    </ScrollView>
  );
}

/** Name and email from the signed-in account; specialization, qualification, experience and fee from `/doctors/me`. */
function DoctorProfileSection({ section, user }: { section: Section<OwnDoctor>; user: AuthUser }) {
  return (
    <SectionCard title="Your profile" refreshing={section.refreshing}>
      <View className="flex-row items-center gap-3 border-b border-border px-5 py-4">
        <Avatar name={user.fullName} src={user.avatarUrl ?? undefined} seed={user.id} size="md" />
        <View className="min-w-0 flex-1">
          <Text variant="label" numberOfLines={1}>
            {user.fullName}
          </Text>
          <Text variant="caption" numberOfLines={1}>
            {user.email}
          </Text>
        </View>
      </View>
      <SectionBody section={section} skeleton={<DetailLinesSkeleton rows={4} label="Loading your profile" />}>
        {({ doctor }) =>
          doctor ? (
            <View className="gap-3 p-5">
              <ProfileLine label="Specialization" value={doctor.specialization} />
              <ProfileLine label="Qualification" value={doctor.qualification} />
              <ProfileLine label="Experience" value={`${doctor.experienceYears} ${doctor.experienceYears === 1 ? "year" : "years"}`} />
              <ProfileLine label="Consultation fee" value={formatFee(doctor.consultationFee)} />
              <View className="flex-row items-center justify-between gap-3">
                <Text variant="body-sm" tone="secondary">
                  Booking status
                </Text>
                <Badge label={doctor.isActive ? "Active" : "Inactive"} tone={doctor.isActive ? "success" : "neutral"} />
              </View>
            </View>
          ) : (
            <EmptyState
              icon="doctor"
              title="Profile details not available"
              description="No doctor record is linked to this account yet. Ask the clinic admin to set it up."
              className="py-8"
            />
          )
        }
      </SectionBody>
    </SectionCard>
  );
}

function ProfileLine({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-3">
      <Text variant="body-sm" tone="secondary">
        {label}
      </Text>
      <Text variant="body-sm" numberOfLines={2} className="min-w-0 flex-1 text-right font-inter-medium">
        {value}
      </Text>
    </View>
  );
}
