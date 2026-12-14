import type { ReactNode } from "react";
import { View } from "react-native";

import { Avatar, Badge, Button, EmptyState, SkeletonText, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatDay, formatTime, greeting } from "../../patients/lib/clinic-time";
import { firstName, formatFee } from "../../patients/lib/layout";
import type { ClinicDoctors, DayAppointments, LaterScheduled, RecentPatients } from "../api/types";
import type { Section } from "../hooks/useSections";
import { bookingsPerDoctor, nextAppointment, nextUpcoming, pendingCount, statusCounts, STATUS_LABELS } from "../lib/dashboard";
import { AppointmentList } from "./AppointmentList";
import { SectionBody, SectionCard, SectionError } from "./SectionCard";
import { AppointmentRowsSkeleton, PersonRowsSkeleton } from "./skeletons/ListRowsSkeleton";
import type { StatValue } from "./StatCard";
import { StatusBadge, STATUS_TONES } from "./StatusBadge";

const INCOMPLETE = "Too many visits today to count here";

/* ---------- Header ---------- */

export function DashboardGreeting({ name, roleLine, now }: { name: string; roleLine: string; now: Date }) {
  return (
    <View className="gap-1">
      <Text variant="h3" accessibilityRole="header" numberOfLines={2}>
        {greeting(now)}, {firstName(name)}
      </Text>
      <Text variant="body-sm" tone="secondary">
        {roleLine}
      </Text>
    </View>
  );
}

/* ---------- Stat values (every number comes from the server) ---------- */

export function statOf<T>(section: Section<T>, pick: (data: T) => number | null, reason = INCOMPLETE): StatValue {
  if (section.status === "loading") return { status: "loading" };
  if (section.status === "error") return { status: "error", onRetry: section.reload };
  const value = pick(section.data);
  return value === null ? { status: "unknown", reason } : { status: "ready", value };
}

/** Pending = scheduled visits that have not started (clinic time): rest of today + server count from tomorrow. */
export function pendingStat(today: Section<DayAppointments>, later: Section<LaterScheduled>, now: Date): StatValue {
  if (today.status === "loading" || later.status === "loading") return { status: "loading" };
  if (today.status === "error" || later.status === "error") {
    return {
      status: "error",
      onRetry: () => {
        if (today.status === "error") today.reload();
        if (later.status === "error") later.reload();
      },
    };
  }
  const value = pendingCount(today.data, later.data.total, now);
  return value === null ? { status: "unknown", reason: INCOMPLETE } : { status: "ready", value };
}

/* ---------- Today's schedule ---------- */

export function TodayScheduleSection({
  section,
  wide,
  onOpen,
  showDoctor = true,
}: {
  section: Section<DayAppointments>;
  wide: boolean;
  onOpen?: (id: string) => void;
  /** Plan 38b: false on the Doctor overview (every row is the doctor's own). */
  showDoctor?: boolean;
}) {
  const subtitle =
    section.status === "ready" && !section.data.complete
      ? `Showing the first ${section.data.rows.length} of ${section.data.total}`
      : "Every visit booked for today, in clinic time";
  return (
    <SectionCard title="Today's schedule" subtitle={subtitle} refreshing={section.refreshing}>
      <SectionBody
        section={section}
        isEmpty={(d) => d.rows.length === 0}
        empty={{ icon: "appointment", title: "No visits today", description: "Bookings for today will appear here." }}
        skeleton={<AppointmentRowsSkeleton wide={wide} showDoctor={showDoctor} chevron={!!onOpen} label="Loading today's schedule" />}
      >
        {(d) => (
          <AppointmentList rows={d.rows} wide={wide} showDoctor={showDoctor} onPress={onOpen ? (a) => onOpen(a.id) : undefined} />
        )}
      </SectionBody>
    </SectionCard>
  );
}

/* ---------- Upcoming (receptionist) ---------- */

type UpcomingProps = {
  today: Section<DayAppointments>;
  later: Section<LaterScheduled>;
  now: Date;
  day: string;
  onOpen?: (id: string) => void;
  /** Plan 38b: false on the Doctor overview. */
  showDoctor?: boolean;
};

/** Shared states for sections built from today's rows and the later-scheduled list: one skeleton, the first error with its own Retry. */
function UpcomingBody({ today, later, render }: Pick<UpcomingProps, "today" | "later"> & {
  render: (today: DayAppointments, later: LaterScheduled) => ReactNode;
}) {
  if (today.status === "loading" || later.status === "loading") return <SkeletonText lines={4} className="p-5" />;
  if (today.status === "error") return <SectionError error={today.error} onRetry={today.reload} />;
  if (later.status === "error") return <SectionError error={later.error} onRetry={later.reload} />;
  return <>{render(today.data, later.data)}</>;
}

/** The one next scheduled visit that hasn't started, shown prominently. */
export function NextAppointmentSection({ today, later, now, day, onOpen, showDoctor = true }: UpcomingProps) {
  return (
    <SectionCard title="Next upcoming appointment" refreshing={today.refreshing || later.refreshing}>
      <UpcomingBody
        today={today}
        later={later}
        render={(t, l) => {
          const next = nextAppointment(t.rows, l.soonest, now);
          if (!next) {
            return (
              <EmptyState
                icon="appointment"
                title="No upcoming appointments"
                description="The next scheduled visit will appear here."
                className="py-8"
              />
            );
          }
          return (
            <View className="gap-4 p-5">
            <View className="flex-row items-center gap-4">
              <View className="items-center justify-center rounded-lg bg-accent-soft px-4 py-3">
                <Text variant="h4" tone="accent">
                  {formatTime(next.startTime)}
                </Text>
                <Text variant="caption" tone="accent">
                  {formatDay(next.date, day)}
                </Text>
              </View>
              <View className="min-w-0 flex-1 gap-1">
                <Text variant="h4" numberOfLines={2}>
                  {next.patient?.fullName ?? "Patient"}
                </Text>
                {showDoctor ? (
                  <Text variant="body-sm" tone="secondary" numberOfLines={1}>
                    {next.doctor.fullName} · {next.doctor.specialization}
                  </Text>
                ) : null}
                <StatusBadge status={next.status} />
              </View>
            </View>
            {onOpen ? (
              <Button title="Open appointment" variant="outline" size="sm" className="self-start" onPress={() => onOpen(next.id)} />
            ) : null}
            </View>
          );
        }}
      />
    </SectionCard>
  );
}

/** The next five scheduled visits that haven't started. */
export function UpcomingSection({ today, later, now, day, wide, onOpen }: UpcomingProps & { wide: boolean }) {
  return (
    <SectionCard
      title="Up next"
      subtitle="The next five scheduled visits that haven't started"
      refreshing={today.refreshing || later.refreshing}
    >
      <UpcomingBody
        today={today}
        later={later}
        render={(t, l) => {
          const rows = nextUpcoming(t.rows, l.soonest, now, 5);
          return rows.length === 0 ? (
            <Text variant="body-sm" tone="secondary" className="p-5">
              No upcoming visits are scheduled.
            </Text>
          ) : (
            <AppointmentList rows={rows} wide={wide} today={day} onPress={onOpen ? (a) => onOpen(a.id) : undefined} />
          );
        }}
      />
    </SectionCard>
  );
}

/* ---------- Status split (today) ---------- */

/**
 * Admin "Appointment overview" (plan 35 D2): today, upcoming (= pending), completed today and
 * cancelled today, above the status bars. Built from data the dashboard already loaded.
 */
export function AppointmentOverviewSection({
  today,
  later,
  now,
}: {
  today: Section<DayAppointments>;
  later: Section<LaterScheduled>;
  now: Date;
}) {
  const countOf = (status: "completed" | "cancelled") =>
    statOf(today, (d) => (d.complete ? d.rows.filter((r) => r.status === status).length : null));
  const cells: { label: string; stat: StatValue }[] = [
    { label: "Today", stat: statOf(today, (d) => d.total) },
    { label: "Upcoming", stat: pendingStat(today, later, now) },
    { label: "Completed today", stat: countOf("completed") },
    { label: "Cancelled today", stat: countOf("cancelled") },
  ];
  return (
    <SectionCard title="Appointment overview" refreshing={today.refreshing || later.refreshing}>
      <View className="flex-row flex-wrap border-b border-border">
        {cells.map((c, i) => (
          <View
            key={c.label}
            className={cn("w-1/2 gap-1 px-5 py-4", i % 2 === 1 && "border-l border-border", i > 1 && "border-t border-border")}
          >
            <Text variant="caption" numberOfLines={1}>
              {c.label}
            </Text>
            <MiniValue label={c.label} stat={c.stat} />
          </View>
        ))}
      </View>
      <StatusBars section={today} />
    </SectionCard>
  );
}

function MiniValue({ label, stat }: { label: string; stat: StatValue }) {
  if (stat.status === "loading") return <SkeletonText lines={1} className="w-10" />;
  if (stat.status === "ready") {
    return (
      <Text variant="h4" accessibilityLabel={`${label}: ${stat.value}`}>
        {stat.value.toLocaleString("en-IN")}
      </Text>
    );
  }
  if (stat.status === "error") {
    return (
      <Button title="Retry" variant="text" size="sm" className="self-start" accessibilityLabel={`${label}: couldn't load. Retry`} onPress={stat.onRetry} />
    );
  }
  return (
    <Text variant="h4" tone="tertiary" accessibilityLabel={`${label}: not available`}>
      —
    </Text>
  );
}

export function StatusSplitSection({ section }: { section: Section<DayAppointments> }) {
  return (
    <SectionCard title="Today by status" refreshing={section.refreshing}>
      <StatusBars section={section} />
    </SectionCard>
  );
}

/** Today's count per real status, with a bar each. */
function StatusBars({ section }: { section: Section<DayAppointments> }) {
  return (
    <>
      <SectionBody
        section={section}
        isEmpty={(d) => d.total === 0}
        empty={{ icon: "appointment", title: "Nothing booked today" }}
        skeletonLines={5}
      >
        {(d) => {
          const counts = statusCounts(d.rows, d.complete);
          if (!counts) {
            return (
              <Text variant="body-sm" tone="secondary" className="p-5">
                {INCOMPLETE}.
              </Text>
            );
          }
          return (
            <View className="gap-3 p-5">
              {counts.map(({ status, count }) => (
                <View key={status} className="gap-1.5">
                  <View className="flex-row items-center justify-between gap-3">
                    <Badge label={STATUS_LABELS[status]} tone={STATUS_TONES[status]} />
                    <Text variant="label">{count}</Text>
                  </View>
                  <View className="h-1.5 overflow-hidden rounded-full bg-surface-secondary">
                    <View
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${d.total === 0 ? 0 : (count / d.total) * 100}%` }}
                    />
                  </View>
                </View>
              ))}
            </View>
          );
        }}
      </SectionBody>
    </>
  );
}

/* ---------- Recent registrations ---------- */

export function RecentPatientsSection({ section, today }: { section: Section<RecentPatients>; today: string }) {
  return (
    <SectionCard title="Newest patients" subtitle="Most recently added patient records" refreshing={section.refreshing}>
      <SectionBody
        section={section}
        isEmpty={(d) => d.patients.length === 0}
        empty={{ icon: "users", title: "No patients yet", description: "New patient records will appear here." }}
        skeleton={<PersonRowsSkeleton rows={3} gap={3} chevron={false} label="Loading newest patients" />}
      >
        {(d) => (
          <View accessibilityRole="list">
            {d.patients.map((p, i) => (
              <View key={p.id} className={cn("flex-row items-center gap-3 px-5 py-3", i > 0 && "border-t border-border")}>
                <Avatar name={p.fullName} seed={p.id} size="sm" />
                <View className="min-w-0 flex-1">
                  <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
                    {p.fullName}
                  </Text>
                  <Text variant="caption" numberOfLines={1}>
                    {p.phone} · Born {formatDay(p.dateOfBirth, today)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </SectionBody>
    </SectionCard>
  );
}

/* ---------- Doctors ---------- */

export function DoctorOverviewSection({
  doctors,
  today,
}: {
  doctors: Section<ClinicDoctors>;
  today: Section<DayAppointments>;
}) {
  const perDoctor = today.status === "ready" ? bookingsPerDoctor(today.data.rows, today.data.complete) : null;
  const subtitle =
    doctors.status === "ready" && doctors.data.total > doctors.data.doctors.length
      ? `Showing ${doctors.data.doctors.length} of ${doctors.data.total}`
      : "Active status and today's bookings";
  return (
    <SectionCard title="Doctors" subtitle={subtitle} refreshing={doctors.refreshing}>
      <SectionBody
        section={doctors}
        isEmpty={(d) => d.doctors.length === 0}
        empty={{ icon: "doctor", title: "No doctors yet" }}
        skeleton={<PersonRowsSkeleton rows={3} gap={3} chevron={false} label="Loading doctors" />}
      >
        {(d) => {
          const sorted = [...d.doctors].sort((a, b) => Number(b.isActive) - Number(a.isActive));
          return (
            <View accessibilityRole="list">
              {sorted.map((doc, i) => {
                const booked = perDoctor?.get(doc.id) ?? 0;
                return (
                  <View
                    key={doc.id}
                    className={cn("flex-row items-center gap-3 px-5 py-3", i > 0 && "border-t border-border")}
                  >
                    <Avatar name={doc.fullName} seed={doc.id} size="sm" />
                    <View className="min-w-0 flex-1">
                      <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
                        {doc.fullName}
                      </Text>
                      <Text variant="caption" numberOfLines={1}>
                        {doc.specialization} · {formatFee(doc.consultationFee)}
                        {doc.isActive && perDoctor ? ` · ${booked} ${booked === 1 ? "visit" : "visits"} today` : ""}
                      </Text>
                    </View>
                    <Badge label={doc.isActive ? "Active" : "Inactive"} tone={doc.isActive ? "success" : "neutral"} />
                  </View>
                );
              })}
            </View>
          );
        }}
      </SectionBody>
    </SectionCard>
  );
}
