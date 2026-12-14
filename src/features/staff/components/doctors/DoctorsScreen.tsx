import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";

import { Avatar, Badge, Button, Chip, Icon, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";

import { BREAKPOINTS, formatFee, layoutFor } from "../../../patients/lib/layout";
import type { DoctorSort } from "../../api/doctors";
import type { DoctorView } from "../../api/types";
import { useStaffDoctors } from "../../hooks/useStaffAppointments";
import { useDoctorDirectory } from "../../hooks/useStaffDoctorScreens";
import { specializationOptions } from "../../lib/doctors";
import type { FrontDeskRole } from "../../nav";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";
import { SectionBody, SectionCard } from "../SectionCard";
import { PersonRowsSkeleton } from "../skeletons/ListRowsSkeleton";

const SORTS: { value: DoctorSort; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "fee", label: "Fee (low → high)" },
  { value: "experience", label: "Experience" },
];

/**
 * Doctor directory (plan 35d). Admins can open every doctor; receptionists see inactive doctors
 * listed but can't open them (the server hides an inactive doctor's profile from non-admins).
 */
export function DoctorsScreen({ role }: { role: FrontDeskRole }) {
  const pull = usePullToRefresh();
  const { width } = useWindowDimensions();
  const phone = layoutFor(width).nav === "tabs";
  const wide = width >= BREAKPOINTS.desktop;
  const [specialization, setSpecialization] = useState<string | null>(null);
  const [sort, setSort] = useState<DoctorSort>("name");
  const [page, setPage] = useState(1);
  const all = useStaffDoctors(); // unfiltered, for the specialization chips
  const list = useDoctorDirectory(specialization, sort, page);
  const specs = all.status === "ready" ? specializationOptions(all.data.doctors) : [];
  const canOpen = (d: DoctorView) => d.isActive || role === "admin";

  return (
    <ScrollView className="flex-1" refreshControl={pull} contentContainerClassName={cn("mx-auto w-full max-w-[1280px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="Doctors"
        description={
          role === "admin"
            ? "Profiles, weekly hours and free times. You can edit a doctor's profile and fee."
            : "Profiles, weekly hours and free times, to help pick a doctor and slot."
        }
      />

      <View className="gap-3">
        {specs.length > 1 ? (
          <View className="flex-row flex-wrap gap-2">
            <Chip
              size="sm"
              label="All specializations"
              selected={specialization === null}
              onPress={() => {
                setSpecialization(null);
                setPage(1);
              }}
            />
            {specs.map((s) => (
              <Chip
                key={s}
                size="sm"
                label={s}
                selected={specialization?.toLowerCase() === s.toLowerCase()}
                onPress={() => {
                  setSpecialization(s);
                  setPage(1);
                }}
              />
            ))}
          </View>
        ) : null}
        <View className="flex-row flex-wrap items-center gap-2">
          <Text variant="label" tone="secondary">
            Sort
          </Text>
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
        title={specialization ?? "All doctors"}
        subtitle={list.status === "ready" ? `${list.data.pagination.total} ${list.data.pagination.total === 1 ? "doctor" : "doctors"}` : undefined}
        refreshing={list.refreshing}
      >
        <SectionBody
          section={list}
          isEmpty={(d) => d.doctors.length === 0}
          empty={{ icon: "doctor", title: "No doctors here", description: "Try another specialization." }}
          skeleton={
            <PersonRowsSkeleton
              rows={6}
              wide={wide}
              columns={[{ className: "flex-1" }, { className: "w-24" }, { className: "w-24" }, { className: "w-24", badge: true }]}
              trailingBadge
              label="Loading doctors"
            />
          }
        >
          {(d) => (
            <>
              <View accessibilityRole="list">
                {wide ? (
                  <View className="flex-row gap-4 border-b border-border bg-surface-secondary px-5 py-2">
                    <Text variant="caption" className="flex-[2] uppercase">Doctor</Text>
                    <Text variant="caption" className="flex-1 uppercase">Qualification</Text>
                    <Text variant="caption" className="w-24 uppercase">Experience</Text>
                    <Text variant="caption" className="w-24 uppercase">Fee</Text>
                    <Text variant="caption" className="w-24 uppercase">Status</Text>
                    <View className="w-5" />
                  </View>
                ) : null}
                {d.doctors.map((doc, i) => (
                  <DoctorRow
                    key={doc.id}
                    doctor={doc}
                    wide={wide}
                    first={i === 0}
                    onPress={canOpen(doc) ? () => router.push(staffPaths.doctor(role, doc.id)) : undefined}
                  />
                ))}
              </View>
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

function DoctorRow({ doctor: d, wide, first, onPress }: { doctor: DoctorView; wide: boolean; first: boolean; onPress?: () => void }) {
  const body = (
    <>
      <View className={cn("min-w-0 flex-row items-center gap-3", wide ? "flex-[2]" : "flex-1")}>
        <Avatar name={d.fullName} seed={d.id} size="sm" />
        <View className="min-w-0 flex-1">
          <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
            {d.fullName}
          </Text>
          <Text variant="caption" numberOfLines={1}>
            {wide ? d.specialization : `${d.specialization} · ${d.experienceYears} yrs · ${formatFee(d.consultationFee)}`}
          </Text>
        </View>
      </View>
      {wide ? (
        <>
          <Text variant="body-sm" numberOfLines={1} className="min-w-0 flex-1">
            {d.qualification}
          </Text>
          <Text variant="body-sm" className="w-24">
            {d.experienceYears} yrs
          </Text>
          <Text variant="body-sm" className="w-24">
            {formatFee(d.consultationFee)}
          </Text>
        </>
      ) : null}
      <View className={wide ? "w-24" : undefined}>
        <Badge label={d.isActive ? "Active" : "Inactive"} tone={d.isActive ? "success" : "neutral"} />
      </View>
      {onPress ? <Icon name="chevron-right" size="sm" tone="tertiary" /> : wide ? <View className="w-5" /> : null}
    </>
  );
  const className = cn("flex-row items-center gap-4 px-5 py-3", !first && "border-t border-border");
  if (!onPress) {
    return (
      <View className={className} accessibilityLabel={`${d.fullName}, inactive`}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${d.fullName}, ${d.specialization}. Open doctor`}
      onPress={onPress}
      className={cn(className, "web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary web:focus-visible:outline-2 web:focus-visible:outline-accent")}
    >
      {body}
    </Pressable>
  );
}
