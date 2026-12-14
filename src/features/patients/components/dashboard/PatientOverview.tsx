import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import type { AuthUser } from "@/shared/api/auth";

import { CancelAppointmentDialog } from "@/features/appointments/components/CancelAppointmentDialog";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";

import type { AppointmentView, DoctorView } from "../../api/types";
import { usePatientAiOpen } from "@/features/patients/assistant/status";
import { useClinicDoctors, useRecentActivity, useUpcomingAppointment } from "../../hooks/useDashboardData";
import { clinicNow, formatLongDate, greeting } from "../../lib/clinic-time";
import { firstName, layoutFor } from "../../lib/layout";
import { AgentDeskAISection } from "./AgentDeskAISection";
import { BookingCTA } from "./BookingCTA";
import { DashboardFooter } from "./DashboardFooter";
import { QuickActionGrid, type QuickAction } from "./QuickActionGrid";
import { DemoBadge } from "../DemoBadge";
import { RecentActivityList } from "./RecentActivityList";
import { RecommendedDoctorSection } from "./RecommendedDoctorSection";
import { UpcomingAppointmentCard } from "./UpcomingAppointmentCard";
import { WelcomeSection } from "./WelcomeSection";

/* Navigation targets. Destinations marked pending in plan 27 render an honest PendingScreen. */
const go = {
  findDoctors: () => router.push("/patient/doctors"),
  book: () => router.push({ pathname: "/patient/doctors", params: { intent: "book" } }),
  visits: () => router.push("/patient/appointments"),
  appointment: (id: string, action?: "reschedule") =>
    router.push({ pathname: "/patient/appointments/[id]", params: action ? { id, action } : { id } }),
  doctor: (id: string, intent?: "book") =>
    router.push({ pathname: "/patient/doctors/[id]", params: intent ? { id, intent } : { id } }),
  assistant: (prompt?: string) =>
    router.push(prompt ? { pathname: "/patient/assistant", params: { prompt } } : "/patient/assistant"),
};

const quickActions: QuickAction[] = [
  { key: "doctors", title: "Find Doctors", description: "Browse the clinic's specialists", icon: "doctor", onPress: go.findDoctors },
  { key: "book", title: "Book Appointment", description: "Pick a doctor and a time", icon: "calendar-plus", onPress: go.book },
  { key: "visits", title: "My Visits", description: "Upcoming and past visits", icon: "calendar-check", onPress: go.visits },
  {
    key: "records",
    title: "Medical Records",
    description: "Reports and documents",
    icon: "records",
    onPress: () => router.push("/patient/records"),
  },
  {
    key: "prescriptions",
    title: "Prescriptions",
    description: "Medicines from your visits",
    icon: "prescription",
    onPress: () => router.push("/patient/prescriptions"),
  },
  {
    key: "payments",
    title: "Payments",
    description: "Receipts and dues",
    icon: "payment",
    soon: true,
    onPress: () => router.push("/patient/payments"),
  },
];

/**
 * Patient Overview. Fetching happens here through hooks; every section below is presentational
 * and gets its data as props. All data is the signed-in patient's own, from the API.
 */
export function PatientOverview({ user }: { user: AuthUser }) {
  const pull = usePullToRefresh();
  const { width } = useWindowDimensions();
  const layout = layoutFor(width);
  const compact = layout.nav === "tabs";
  const now = new Date();
  const today = clinicNow(now).date;

  const upcoming = useUpcomingAppointment();
  const activity = useRecentActivity();
  const doctors = useClinicDoctors();
  const [cancelling, setCancelling] = useState<AppointmentView | null>(null);

  const doctorActions = {
    onViewProfile: (d: DoctorView) => go.doctor(d.id),
    onBook: (d: DoctorView) => go.doctor(d.id, "book"),
  };

  const welcome = (
    <WelcomeSection
      greeting={greeting(now)}
      firstName={firstName(user.fullName)}
      dateLabel={formatLongDate(today)}
      compact={compact}
    />
  );
  const booking = <BookingCTA onBook={go.book} onFindDoctor={go.findDoctors} compact={compact} />;
  const upcomingCard = (
    <View className="gap-2">
      <DemoBadge />
      <UpcomingAppointmentCard
        upcoming={upcoming}
        today={today}
        compact={compact}
        onBook={go.book}
        onViewDetails={(a) => go.appointment(a.id)}
        onReschedule={(a) => go.appointment(a.id, "reschedule")}
        onCancel={setCancelling}
      />
    </View>
  );
  const quick = <QuickActionGrid actions={quickActions} columns={layout.quickColumns} />;
  // Plan 70g: "Coming soon" goes only while the live patient assistant is open.
  const aiLive = usePatientAiOpen();
  const ai = <AgentDeskAISection onOpen={go.assistant} live={aiLive} />;
  const activityList = (
    <View className="gap-2">
      <DemoBadge />
      <RecentActivityList activity={activity} today={today} onOpen={(item) => go.appointment(item.appointmentId)} />
    </View>
  );

  return (
    <>
      <ScrollView
        className="flex-1"
        refreshControl={pull}
        contentContainerClassName={compact ? "gap-8 px-5 pb-8 pt-5" : "gap-10 px-8 pb-10 pt-8"}
      >
        {layout.columns === 2 ? (
          <View className="mx-auto w-full max-w-[1200px] flex-row items-start gap-8">
            <View className="min-w-0 flex-1 gap-10">
              {welcome}
              {booking}
              {upcomingCard}
              {quick}
            </View>
            <View className="w-90 gap-10">
              {ai}
              <RecommendedDoctorSection doctors={doctors} arrangement="stack" onSeeAll={go.findDoctors} {...doctorActions} />
              {activityList}
            </View>
          </View>
        ) : (
          <View className={compact ? "gap-8" : "mx-auto w-full max-w-[760px] gap-10"}>
            {welcome}
            {booking}
            {upcomingCard}
            {quick}
            {ai}
            <RecommendedDoctorSection
              doctors={doctors}
              arrangement={compact ? "carousel" : "grid"}
              onSeeAll={go.findDoctors}
              {...doctorActions}
            />
            {activityList}
          </View>
        )}
        <View className={layout.columns === 2 ? "mx-auto w-full max-w-[1200px]" : compact ? "" : "mx-auto w-full max-w-[760px]"}>
          <DashboardFooter />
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
