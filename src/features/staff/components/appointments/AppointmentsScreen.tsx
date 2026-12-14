import { router, useLocalSearchParams, type Href } from "expo-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Button, Card, Chip, keyboardScroll, Select, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";
import { updateFilters } from "@/shared/lib/navigate";

import { BREAKPOINTS, layoutFor } from "../../../patients/lib/layout";
import { formatDay } from "../../../patients/lib/clinic-time";
import { getPatientName } from "../../api/appointments";
import type { AppointmentStatus } from "../../api/types";
import { useAppointmentList, useStaffDoctors } from "../../hooks/useStaffAppointments";
import {
  filtersToParams,
  parseFilters,
  RANGE_LABELS,
  RANGES,
  withFilter,
  type AppointmentFilters,
} from "../../lib/appointment-filters";
import { clinicDay, STATUS_LABELS, STATUS_ORDER } from "../../lib/dashboard";
import type { FrontDeskRole } from "../../nav";
import { staffPaths } from "../../paths";
import { AppointmentList } from "../AppointmentList";
import { DateRangeSheet } from "../DateRangeSheet";
import { PageHeader } from "../PageHeader";
import { SectionBody, SectionCard } from "../SectionCard";
import { AppointmentRowsSkeleton } from "../skeletons/ListRowsSkeleton";
import { PatientPicker, type PickedPatient } from "./PatientPicker";

const ALL = "all";

/** Appointment list for admins and receptionists (plan 35b). Filters live in the URL, so they survive opening a visit. */
export function AppointmentsScreen({ role }: { role: FrontDeskRole }) {
  const pull = usePullToRefresh();
  const params = useLocalSearchParams();
  const filters = parseFilters(params);
  const { width } = useWindowDimensions();
  const phone = layoutFor(width).nav === "tabs";
  const wide = width >= BREAKPOINTS.desktop;
  const list = useAppointmentList(filters);
  const doctors = useStaffDoctors();
  const today = clinicDay(new Date()).today;
  const [picking, setPicking] = useState(false);

  const apply = (next: AppointmentFilters) => {
    const qs = Object.entries(filtersToParams(next))
      .filter((e): e is [string, string] => e[1] !== undefined)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join("&");
    updateFilters(`/staff/${role}/appointments${qs ? `?${qs}` : ""}` as Href);
  };

  const doctorOptions = useMemo(
    () => [
      { label: "All doctors", value: ALL },
      ...(doctors.status === "ready" ? doctors.data.doctors.map((d) => ({ label: d.fullName, value: d.id })) : []),
    ],
    [doctors],
  );

  return (
    <ScrollView className="flex-1" {...keyboardScroll} refreshControl={pull} contentContainerClassName={cn("mx-auto w-full max-w-[1280px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="Appointments"
        description="Every visit in the clinic, in India time."
        actions={<Button title="Book appointment" size="md" onPress={() => router.push(staffPaths.book(role))} />}
      />

      <Card tone="outline" padding="lg" className="gap-5">
        <FilterRow label="When">
          {RANGES.filter((r) => r !== "custom").map((r) => (
            <Chip
              key={r}
              size="sm"
              label={RANGE_LABELS[r]}
              selected={filters.range === r}
              onPress={() => apply(withFilter(filters, { range: r }))}
            />
          ))}
          <Chip
            size="sm"
            label={
              filters.range === "custom" && filters.from && filters.to
                ? `${formatDay(filters.from, today)} – ${formatDay(filters.to, today)}`
                : "Custom…"
            }
            selected={filters.range === "custom"}
            accessibilityLabel="Choose a custom date range"
            onPress={() => setPicking(true)}
          />
        </FilterRow>
        <FilterRow label="Status">
          <Chip size="sm" label="All" selected={filters.status === null} onPress={() => apply(withFilter(filters, { status: null }))} />
          {STATUS_ORDER.map((s: AppointmentStatus) => (
            <Chip
              key={s}
              size="sm"
              label={STATUS_LABELS[s]}
              selected={filters.status === s}
              onPress={() => apply(withFilter(filters, { status: s }))}
            />
          ))}
        </FilterRow>
        <View className={cn("gap-4", !phone && "flex-row items-start")}>
          <View className="min-w-0 flex-1">
            <Select
              label="Doctor"
              value={filters.doctorId ?? ALL}
              options={doctorOptions}
              disabled={doctors.status !== "ready"}
              hint={doctors.status === "error" ? "Couldn't load doctors" : undefined}
              onChange={(v) => apply(withFilter(filters, { doctorId: v === ALL ? null : v }))}
            />
          </View>
          <View className="min-w-0 flex-1">
            <PatientFilter
              patientId={filters.patientId}
              onChange={(p) => apply(withFilter(filters, { patientId: p?.id ?? null }))}
            />
          </View>
        </View>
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
        title="Results"
        subtitle={
          list.status === "ready"
            ? `${list.data.pagination.total} ${list.data.pagination.total === 1 ? "appointment" : "appointments"}`
            : undefined
        }
        refreshing={list.refreshing}
      >
        <SectionBody
          section={list}
          isEmpty={(d) => d.appointments.length === 0}
          empty={{ icon: "appointment", title: "No appointments match", description: "Try another date range or clear a filter." }}
          skeleton={<AppointmentRowsSkeleton wide={wide} rows={6} />}
        >
          {(d) => (
            <>
              <AppointmentList
                rows={d.appointments}
                wide={wide}
                today={today}
                onPress={(a) => router.push(staffPaths.appointment(role, a.id))}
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
    </ScrollView>
  );
}

export function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text variant="label" tone="secondary">
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-2">{children}</View>
    </View>
  );
}

/** The patient filter. A patient picked from the URL is looked up by ID for the name only. */
function PatientFilter({ patientId, onChange }: { patientId: string | null; onChange: (p: PickedPatient | null) => void }) {
  const [known, setKnown] = useState<PickedPatient | null>(null);
  const [lookupFailed, setLookupFailed] = useState(false);

  // Plan 77: a new lookup starts without the old failure, cleared while rendering (not in the effect).
  const lookupKey = `${patientId ?? ""}|${known?.id ?? ""}`;
  const [prevLookupKey, setPrevLookupKey] = useState(lookupKey);
  if (lookupKey !== prevLookupKey) {
    setPrevLookupKey(lookupKey);
    if (patientId && known?.id !== patientId) setLookupFailed(false);
  }

  useEffect(() => {
    if (!patientId || known?.id === patientId) return;
    let current = true;
    getPatientName(patientId)
      .then((p) => current && setKnown(p))
      .catch(() => current && setLookupFailed(true));
    return () => {
      current = false;
    };
  }, [patientId, known?.id]);

  const value = patientId ? (known?.id === patientId ? known : { id: patientId, fullName: lookupFailed ? "Selected patient" : "Loading…" }) : null;
  return (
    <PatientPicker
      label="Patient"
      value={value}
      onChange={(p) => {
        setKnown(p);
        onChange(p);
      }}
    />
  );
}
