import { router } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { Button } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";

import { formatLongDate } from "../../patients/lib/clinic-time";
import { BREAKPOINTS, layoutFor } from "../../patients/lib/layout";
import { useStaffDashboard } from "../hooks/useStaffDashboard";
import { clinicDay } from "../lib/dashboard";
import type { FrontDeskRole } from "../nav";
import { staffPaths } from "../paths";
import {
  DashboardGreeting,
  DoctorOverviewSection,
  NextAppointmentSection,
  RecentPatientsSection,
  AppointmentOverviewSection,
  TodayScheduleSection,
  UpcomingSection,
  pendingStat,
  statOf,
} from "./DashboardSections";
import { MyRequestsCard } from "./requests/MyRequestsCard";
import { StatCard } from "./StatCard";

/* The Admin and Receptionist dashboards (plan 34). Same four requests, same components; each
role picks its own numbers and sections. Every value is from the API. Sections without an API
(trends, audit activity, waiting queue, check-ins, clinic name) are left out, not faked. */

export function StaffDashboardScreen({ role, user }: { role: FrontDeskRole; user: AuthUser }) {
  const pull = usePullToRefresh();
  const { width } = useWindowDimensions();
  const layout = layoutFor(width);
  const twoColumns = layout.columns === 2;
  // Tables need room; below desktop width, rows become cards.
  const wide = width >= BREAKPOINTS.desktop;
  const { sections, now, day } = useStaffDashboard();
  const { today, later, patients, doctors } = sections;
  const time = clinicDay(now).time;
  const open = (id: string) => router.push(staffPaths.appointment(role, id));

  const todayCount = statOf(today, (d) => d.total);
  const pending = pendingStat(today, later, now);

  const stats =
    role === "admin"
      ? [
          <StatCard key="patients" label="Total patients" icon="users" stat={statOf(patients, (d) => d.total)} />,
          <StatCard key="doctors" label="Total doctors" icon="doctor" stat={statOf(doctors, (d) => d.total)} />,
          <StatCard key="today" label="Today's appointments" icon="appointment" stat={todayCount} />,
          <StatCard key="pending" label="Pending" icon="clock" hint="Scheduled, not started yet" stat={pending} />,
        ]
      : [
          <StatCard key="today" label="Today's appointments" icon="appointment" stat={todayCount} />,
          <StatCard key="pending" label="Pending" icon="clock" hint="Scheduled, not started yet" stat={pending} />,
          <StatCard
            key="completed"
            label="Completed today"
            icon="calendar-check"
            stat={statOf(today, (d) => (d.complete ? d.rows.filter((r) => r.status === "completed").length : null))}
          />,
        ];

  const main =
    role === "admin" ? (
      <>
        <TodayScheduleSection section={today} wide={wide} onOpen={open} />
        <RecentPatientsSection section={patients} today={day} />
      </>
    ) : (
      <>
        <NextAppointmentSection today={today} later={later} now={now} day={day} onOpen={open} />
        <TodayScheduleSection section={today} wide={wide} onOpen={open} />
        <UpcomingSection today={today} later={later} now={now} day={day} wide={wide} onOpen={open} />
      </>
    );

  const side =
    role === "admin" ? (
      <>
        <AppointmentOverviewSection today={today} later={later} now={now} />
        <DoctorOverviewSection doctors={doctors} today={today} />
      </>
    ) : (
      <>
        {/* Plan 36c: demo-only sample card; renders nothing outside demo mode. */}
        <MyRequestsCard />
        <DoctorOverviewSection doctors={doctors} today={today} />
        <RecentPatientsSection section={patients} today={day} />
      </>
    );

  return (
    <ScrollView
      className="flex-1"
      refreshControl={pull}
      contentContainerClassName={cn("mx-auto w-full max-w-[1280px] gap-6 pb-safe", layout.nav === "tabs" ? "p-4" : "p-8")}
    >
      <View className={cn("gap-4", layout.nav !== "tabs" && "flex-row items-end")}>
        <View className="min-w-0 flex-1">
          <DashboardGreeting
            name={user.fullName}
            now={now}
            roleLine={`${formatLongDate(day)} · ${time} clinic time · ${role === "admin" ? "Admin" : "Front desk"}`}
          />
        </View>
        <Button title="Book appointment" size="md" onPress={() => router.push(staffPaths.book(role))} />
      </View>
      <StatGrid columns={layout.nav === "tabs" ? 2 : stats.length}>{stats}</StatGrid>
      {twoColumns ? (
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

/** Stat cards in rows of `columns`; the last row keeps its cells the same width. */
export function StatGrid({ columns, children }: { columns: number; children: ReactNode[] }) {
  const rows: ReactNode[][] = [];
  for (let i = 0; i < children.length; i += columns) rows.push(children.slice(i, i + columns));
  return (
    <View className="gap-4">
      {rows.map((row, r) => (
        <View key={r} className="flex-row gap-4">
          {row}
          {Array.from({ length: columns - row.length }, (_, k) => (
            <View key={`pad-${k}`} className="flex-1" />
          ))}
        </View>
      ))}
    </View>
  );
}
