import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";

import { Avatar, Badge, Button, Chip, Icon, Input, keyboardScroll, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";

import { formatDay } from "../../../patients/lib/clinic-time";
import { BREAKPOINTS, layoutFor } from "../../../patients/lib/layout";
import type { PatientSort } from "../../api/patients";
import type { PatientSummary } from "../../api/types";
import { usePatientDirectory } from "../../hooks/useStaffPatients";
import { clinicDay } from "../../lib/dashboard";
import { ageLabel, searchTerm } from "../../lib/patients";
import type { FrontDeskRole } from "../../nav";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";
import { SectionBody, SectionCard } from "../SectionCard";
import { PersonRowsSkeleton } from "../skeletons/ListRowsSkeleton";

const SORTS: { value: PatientSort; label: string }[] = [
  { value: "name", label: "Name A–Z" },
  { value: "createdAt", label: "Newest first" },
];

/** Waits until typing pauses before the value changes, so search sends one request, not one per key. */
function useDebounced<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/**
 * Patient directory for admins and receptionists (plan 35c). Search runs on the server (name or
 * phone, at least 2 characters). The search text stays in memory only, never in the URL.
 */
export function PatientsScreen({ role }: { role: FrontDeskRole }) {
  const pull = usePullToRefresh();
  const { width } = useWindowDimensions();
  const phone = layoutFor(width).nav === "tabs";
  const wide = width >= BREAKPOINTS.desktop;
  const [text, setText] = useState("");
  const [sort, setSort] = useState<PatientSort>("name");
  const [page, setPage] = useState(1);
  const query = useDebounced(text);
  const list = usePatientDirectory(query, sort, page);
  const today = clinicDay(new Date()).today;
  const searching = searchTerm(query) !== undefined;

  return (
    <ScrollView className="flex-1" {...keyboardScroll} refreshControl={pull} contentContainerClassName={cn("mx-auto w-full max-w-[1280px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="Patients"
        description="Every patient record at the clinic."
        actions={<Button title="Register patient" size="md" onPress={() => router.push(staffPaths.registerPatient(role))} />}
      />

      <View className={cn("gap-4", !phone && "flex-row items-end")}>
        <View className="min-w-0 flex-1">
          <Input
            label="Search"
            icon="search"
            placeholder="Name or phone, e.g. Rahul or +9198"
            value={text}
            onChangeText={(v) => {
              setText(v);
              setPage(1); // a new search starts at page 1
            }}
            autoCorrect={false}
            autoCapitalize="none"
            hint={text.trim().length === 1 ? "Type at least 2 characters" : undefined}
          />
        </View>
        <View className="flex-row gap-2 pb-1">
          {SORTS.map((s) => (
            <Chip
              key={s.value}
              size="sm"
              label={s.label}
              selected={sort === s.value}
              onPress={() => {
                setSort(s.value);
                setPage(1);
              }}
            />
          ))}
        </View>
      </View>

      <SectionCard
        title={searching ? "Search results" : "All patients"}
        subtitle={list.status === "ready" ? `${list.data.pagination.total} ${list.data.pagination.total === 1 ? "patient" : "patients"}` : undefined}
        refreshing={list.refreshing}
      >
        <SectionBody
          section={list}
          isEmpty={(d) => d.patients.length === 0}
          empty={
            searching
              ? { icon: "search", title: "No patients match", description: "Check the spelling, or search by phone with the country code." }
              : { icon: "users", title: "No patients yet", description: "Registered patients will appear here." }
          }
          skeleton={
            <PersonRowsSkeleton
              rows={6}
              wide={wide}
              columns={[{ className: "flex-1" }, { className: "w-44" }]}
              label="Loading patients"
            />
          }
        >
          {(d) => (
            <>
              <PatientRows
                rows={d.patients}
                wide={wide}
                today={today}
                onPress={(p) => router.push(staffPaths.patient(role, p.id))}
              />
              {d.pagination.totalPages > 1 ? (
                <View className="flex-row items-center justify-between gap-3 border-t border-border px-5 py-3">
                  <Button title="Previous" variant="outline" size="sm" disabled={page <= 1} onPress={() => setPage((p) => p - 1)} />
                  <Text variant="body-sm" tone="secondary">
                    Page {d.pagination.page} of {d.pagination.totalPages}
                  </Text>
                  <Button
                    title="Next"
                    variant="outline"
                    size="sm"
                    disabled={page >= d.pagination.totalPages}
                    onPress={() => setPage((p) => p + 1)}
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

function PatientRows({
  rows,
  wide,
  today,
  onPress,
}: {
  rows: readonly PatientSummary[];
  wide: boolean;
  today: string;
  onPress: (p: PatientSummary) => void;
}) {
  return (
    <View accessibilityRole="list">
      {wide ? (
        <View className="flex-row gap-4 border-b border-border bg-surface-secondary px-5 py-2">
          <Text variant="caption" className="flex-[2] uppercase">Patient</Text>
          <Text variant="caption" className="flex-1 uppercase">Phone</Text>
          <Text variant="caption" className="w-44 uppercase">Date of birth</Text>
          <View className="w-5" />
        </View>
      ) : null}
      {rows.map((p, i) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          accessibilityLabel={`${p.fullName}. Open patient`}
          onPress={() => onPress(p)}
          className={cn(
            "flex-row items-center gap-4 px-5 py-3 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary web:focus-visible:outline-2 web:focus-visible:outline-accent",
            i > 0 && "border-t border-border",
          )}
        >
          <View className={cn("min-w-0 flex-row items-center gap-3", wide ? "flex-[2]" : "flex-1")}>
            <Avatar name={p.fullName} seed={p.id} size="sm" />
            <View className="min-w-0 flex-1">
              <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
                {p.fullName}
              </Text>
              {!wide ? (
                <Text variant="caption" numberOfLines={1}>
                  {p.phone} · {ageLabel(p.dateOfBirth, today)}
                </Text>
              ) : null}
            </View>
          </View>
          {wide ? (
            <>
              <Text variant="body-sm" numberOfLines={1} className="min-w-0 flex-1">
                {p.phone}
              </Text>
              <View className="w-44 flex-row items-center gap-2">
                <Text variant="body-sm" numberOfLines={1}>
                  {formatDay(p.dateOfBirth, today)}
                </Text>
                <Badge label={ageLabel(p.dateOfBirth, today)} />
              </View>
            </>
          ) : null}
          <Icon name="chevron-right" size="sm" tone="tertiary" />
        </Pressable>
      ))}
    </View>
  );
}
