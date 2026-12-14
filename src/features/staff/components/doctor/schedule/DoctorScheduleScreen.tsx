import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { EmptyState, Icon, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";

import { formatLongDate } from "../../../../patients/lib/clinic-time";
import { layoutFor } from "../../../../patients/lib/layout";
import { useDoctorFreeTimes, useDoctorSchedule } from "../../../hooks/useDoctorSchedule";
import { useNow } from "../../../hooks/useNow";
import { clinicDay } from "../../../lib/dashboard";
import { PageHeader } from "../../PageHeader";
import { SectionBody, SectionCard } from "../../SectionCard";
import { MonthCalendar } from "./MonthCalendar";
import { SampleScheduleSection } from "./SampleScheduleSection";
import { TimeChips } from "./TimeChips";
import { WeeklyHoursList } from "./WeeklyHoursList";

/**
 * The doctor's schedule (plan 38e, decision 2). Real weekly hours (`/doctors/:id/schedule`) and
 * free times per day (`/doctors/:id/availability`), both read-only: there is no API to change hours
 * or list days off. Free times already account for hours, days off, bookings and the 15-minute
 * cut-off, all on the server. In development demo mode, a separate sample editor follows.
 */
export function DoctorScheduleScreen() {
  const pull = usePullToRefresh();
  const own = useDoctorSchedule();
  const now = useNow();
  const today = clinicDay(now).today;
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";

  return (
    <ScrollView className="flex-1" refreshControl={pull} contentContainerClassName={cn("mx-auto w-full max-w-[1280px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader title="Schedule" description="Your weekly hours and free times, in India time." />
      <View className="flex-row items-start gap-3">
        <Icon name="info" tone="secondary" />
        <Text variant="body-sm" tone="secondary" className="flex-1">
          Your hours and days off are set by the clinic and can&apos;t be changed here yet. Days off aren&apos;t listed separately: on a day
          off, the calendar shows no free times.
        </Text>
      </View>

      <SectionBody section={own} skeletonLines={6}>
        {(d) => {
          if (!d.doctor) {
            return (
              <EmptyState
                icon="doctor"
                title="No schedule to show"
                description="No doctor record is linked to this account yet. Ask the clinic admin to set it up."
              />
            );
          }
          if (d.inactive || !d.schedule) {
            return (
              <EmptyState
                icon="calendar"
                title="Your profile is inactive"
                description="Patients can't book you while your profile is inactive, so there are no hours or free times to show. Ask the clinic admin."
              />
            );
          }
          const schedule = d.schedule;
          return (
            <View className={cn("gap-6", !phone && "flex-row items-start")}>
              <View className="min-w-0 flex-1">
                <SectionCard title="Weekly hours" subtitle="Repeats every week · India time" refreshing={own.refreshing}>
                  {schedule.days.length === 0 ? (
                    <Text variant="body-sm" tone="secondary" className="p-5">
                      No weekly hours are set, so patients can&apos;t book you yet.
                    </Text>
                  ) : (
                    <WeeklyHoursList days={schedule.days} />
                  )}
                </SectionCard>
              </View>
              <View className="min-w-0 flex-1">
                <FreeTimesCard doctorId={d.doctor.id} today={today} />
              </View>
            </View>
          );
        }}
      </SectionBody>

      <SampleScheduleSection />
    </ScrollView>
  );
}

function FreeTimesCard({ doctorId, today }: { doctorId: string; today: string }) {
  const [date, setDate] = useState(today);
  const free = useDoctorFreeTimes(doctorId, date);
  return (
    <SectionCard title="Free times" subtitle="Pick a day, up to 90 days ahead" refreshing={free.refreshing}>
      <View className="gap-4 p-5">
        <MonthCalendar today={today} selected={date} onSelect={setDate} />
        <Text variant="label">{formatLongDate(date)}</Text>
      </View>
      <SectionBody
        section={free}
        isEmpty={(a) => a.slots.length === 0}
        empty={{ icon: "calendar", title: "No free times", description: "A day off, outside your hours, or fully booked." }}
        skeletonLines={2}
      >
        {(a) => (
          <View className="gap-2 px-5 pb-5">
            <Text variant="caption">
              {a.slots.length} free {a.slots.length === 1 ? "time" : "times"}
            </Text>
            <TimeChips slots={a.slots} label={`Free times on ${formatLongDate(date)}`} />
          </View>
        )}
      </SectionBody>
    </SectionCard>
  );
}
