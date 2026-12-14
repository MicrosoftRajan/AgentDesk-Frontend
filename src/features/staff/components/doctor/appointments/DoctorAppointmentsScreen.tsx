import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";

import { Badge, Button, Card, Chip, Icon, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";
import { updateFilters } from "@/shared/lib/navigate";

import { formatDay, formatVisit } from "../../../../patients/lib/clinic-time";
import { BREAKPOINTS, layoutFor } from "../../../../patients/lib/layout";
import { getPatientName } from "../../../api/appointments";
import type { AppointmentStatus } from "../../../api/types";
import { useDoctorDemoState, sampleSelfDoctorId } from "../../../hooks/useDoctorDemo";
import { useAppointmentList } from "../../../hooks/useStaffAppointments";
import { filtersToParams, RANGE_LABELS, RANGES, withFilter, type AppointmentFilters } from "../../../lib/appointment-filters";
import { clinicDay, STATUS_LABELS, STATUS_ORDER } from "../../../lib/dashboard";
import { doctorFilters, sampleVisitRows } from "../../../lib/doctor-appointments";
import { doctorPaths } from "../../../paths";
import { AppointmentList } from "../../AppointmentList";
import { FilterRow } from "../../appointments/AppointmentsScreen";
import { DateRangeSheet } from "../../DateRangeSheet";
import { PageHeader } from "../../PageHeader";
import { SectionBody, SectionCard } from "../../SectionCard";
import { AppointmentRowsSkeleton } from "../../skeletons/ListRowsSkeleton";
import { StatusBadge } from "../../StatusBadge";
import { SampleVisitsBanner } from "./SampleVisitsBanner";

/**
 * The doctor's own appointments (plan 38c). Real API, read-only: the server returns only this
 * doctor's visits, and doctors can't book, cancel or reschedule real appointments (decision 1).
 * Filters (when, status, and a patient chosen from a patient page) live in the URL. There is no
 * text search: the API has none, and filtering one page on the device would give wrong results.
 * In development demo mode a separate, labelled "Sample visits" section follows the real list.
 */
export function DoctorAppointmentsScreen() {
  const pull = usePullToRefresh();
  const params = useLocalSearchParams();
  const filters = doctorFilters(params);
  const { width } = useWindowDimensions();
  const phone = layoutFor(width).nav === "tabs";
  const wide = width >= BREAKPOINTS.desktop;
  const list = useAppointmentList(filters);
  const today = clinicDay(new Date()).today;
  const [picking, setPicking] = useState(false);

  const apply = (next: AppointmentFilters) => {
    const qs = Object.entries(filtersToParams({ ...next, doctorId: null }))
      .filter((e): e is [string, string] => e[1] !== undefined)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join("&");
    updateFilters(doctorPaths.appointments(qs));
  };

  return (
    <ScrollView className="flex-1" refreshControl={pull} contentContainerClassName={cn("mx-auto w-full max-w-[1280px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader title="Appointments" description="Your visits, in India time. Changes are made by the front desk." />

      <Card tone="outline" padding="lg" className="gap-5">
        <FilterRow label="When">
          {RANGES.filter((r) => r !== "custom").map((r) => (
            <Chip key={r} size="sm" label={RANGE_LABELS[r]} selected={filters.range === r} onPress={() => apply(withFilter(filters, { range: r }))} />
          ))}
          <Chip
            size="sm"
            label={
              filters.range === "custom" && filters.from && filters.to ? `${formatDay(filters.from, today)} – ${formatDay(filters.to, today)}` : "Custom…"
            }
            selected={filters.range === "custom"}
            accessibilityLabel="Choose a custom date range"
            onPress={() => setPicking(true)}
          />
        </FilterRow>
        <FilterRow label="Status">
          <Chip size="sm" label="All" selected={filters.status === null} onPress={() => apply(withFilter(filters, { status: null }))} />
          {STATUS_ORDER.map((s: AppointmentStatus) => (
            <Chip key={s} size="sm" label={STATUS_LABELS[s]} selected={filters.status === s} onPress={() => apply(withFilter(filters, { status: s }))} />
          ))}
        </FilterRow>
        {filters.patientId ? (
          <PatientChip patientId={filters.patientId} onClear={() => apply(withFilter(filters, { patientId: null }))} />
        ) : null}
      </Card>

      <DateRangeSheet
        visible={picking}
        today={today}
        initial={{ from: filters.from, to: filters.to }}
        onClose={() => setPicking(false)}
        onApply={({ from, to }) => {
          setPicking(false);
          apply(withFilter(filters, { range: "custom", from, to }));
        }}
      />

      <SectionCard
        title="Your appointments"
        subtitle={
          list.status === "ready" ? `${list.data.pagination.total} ${list.data.pagination.total === 1 ? "appointment" : "appointments"}` : undefined
        }
        refreshing={list.refreshing}
      >
        <SectionBody
          section={list}
          isEmpty={(d) => d.appointments.length === 0}
          empty={{ icon: "appointment", title: "No appointments match", description: "Try another date range or clear a filter." }}
          skeleton={<AppointmentRowsSkeleton wide={wide} showDoctor={false} rows={6} />}
        >
          {(d) => (
            <>
              <AppointmentList
                rows={d.appointments}
                wide={wide}
                today={today}
                showDoctor={false}
                onPress={(a) => router.push(doctorPaths.appointment(a.id))}
              />
              {d.pagination.totalPages > 1 ? (
                <View className="flex-row items-center justify-between gap-3 border-t border-border px-5 py-3">
                  <Button
                    title="Previous"
                    variant="outline"
                    size="sm"
                    disabled={filters.page <= 1}
                    onPress={() => apply({ ...filters, page: filters.page - 1 })}
                  />
                  <Text variant="body-sm" tone="secondary">
                    Page {d.pagination.page} of {d.pagination.totalPages}
                  </Text>
                  <Button
                    title="Next"
                    variant="outline"
                    size="sm"
                    disabled={filters.page >= d.pagination.totalPages}
                    onPress={() => apply({ ...filters, page: filters.page + 1 })}
                  />
                </View>
              ) : null}
            </>
          )}
        </SectionBody>
      </SectionCard>

      <SampleVisitsSection status={filters.status} today={today} />
    </ScrollView>
  );
}

/** The patient filter, set from a patient page. Only the name is looked up (GET /patients/:id); nothing else is kept. */
function PatientChip({ patientId, onClear }: { patientId: string; onClear: () => void }) {
  const [name, setName] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // Plan 77: a different patient starts empty, reset while rendering; the effect only looks the name up.
  const [prevPatientId, setPrevPatientId] = useState(patientId);
  if (patientId !== prevPatientId) {
    setPrevPatientId(patientId);
    setName(null);
    setFailed(false);
  }
  useEffect(() => {
    let current = true;
    getPatientName(patientId)
      .then((p) => current && setName(p.fullName))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [patientId]);
  const label = name ?? (failed ? "Selected patient" : "Loading…");
  return (
    <FilterRow label="Patient">
      <Chip size="sm" label={label} selected accessibilityLabel={`Patient filter: ${label}`} />
      <Button title="Clear" variant="text" size="sm" accessibilityLabel="Clear the patient filter" onPress={onClear} />
    </FilterRow>
  );
}

/** Demo mode only. The sample doctor's visits, kept apart from the real list and labelled as samples. */
function SampleVisitsSection({ status, today }: { status: AppointmentStatus | null; today: string }) {
  const state = useDoctorDemoState();
  // Literal guard, so production builds drop this section entirely.
  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") || !state) return null;
  const rows = sampleVisitRows(state, sampleSelfDoctorId(state)).filter((r) => status === null || r.visit.status === status);
  return (
    <View className="gap-4">
      <SampleVisitsBanner />
      <SectionCard title="Sample visits" subtitle={`${rows.length} sample ${rows.length === 1 ? "visit" : "visits"} · Dr Arjun Sharma (Sample)`}>
        {rows.length === 0 ? (
          <Text variant="body-sm" tone="secondary" className="p-5">
            No sample visits match this status.
          </Text>
        ) : (
          <View accessibilityRole="list">
            {rows.map(({ visit, patientName }, i) => (
              <Pressable
                key={visit.id}
                accessibilityRole="button"
                accessibilityLabel={`Sample visit: ${patientName}, ${formatVisit(visit.date, visit.startTime, today)}. Open`}
                onPress={() => router.push(doctorPaths.sampleVisit(visit.id))}
                className={cn(
                  "flex-row items-center gap-3 px-5 py-3 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary",
                  i > 0 && "border-t border-border",
                )}
              >
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
                    {patientName}
                  </Text>
                  <Text variant="caption" numberOfLines={1}>
                    {formatVisit(visit.date, visit.startTime, today)}
                    {visit.reason ? ` · ${visit.reason}` : ""}
                  </Text>
                </View>
                <Badge label="Sample" tone="neutral" />
                <StatusBadge status={visit.status} />
                <Icon name="chevron-right" size="sm" tone="tertiary" />
              </Pressable>
            ))}
          </View>
        )}
      </SectionCard>
    </View>
  );
}
