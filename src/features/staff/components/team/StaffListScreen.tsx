import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";

import { ROLE_LABELS } from "@/shared/auth/roles";
import { Avatar, Badge, Button, Chip, Icon, Input, keyboardScroll, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";

import { BREAKPOINTS, layoutFor } from "../../../patients/lib/layout";
import type { StaffMember } from "../../api/staff";
import { useStaffDirectory } from "../../hooks/useStaffTeam";
import { staffStatus, type StaffRole } from "../../lib/team";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";
import { SectionBody, SectionCard } from "../SectionCard";
import { PersonRowsSkeleton } from "../skeletons/ListRowsSkeleton";

const FILTERS: { value: StaffRole | undefined; label: string }[] = [
  { value: undefined, label: "Everyone" },
  { value: "admin", label: "Admins" },
  { value: "receptionist", label: "Receptionists" },
  { value: "doctor", label: "Doctors" },
];

function useDebounced<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/**
 * Staff accounts (plan 40), admin only: everyone who works at the clinic, never patients. Search
 * runs on the server (name or email). The search text stays in memory only, never in the URL.
 */
export function StaffListScreen() {
  const pull = usePullToRefresh();
  const { width } = useWindowDimensions();
  const phone = layoutFor(width).nav === "tabs";
  const wide = width >= BREAKPOINTS.desktop;
  const [text, setText] = useState("");
  const [role, setRole] = useState<StaffRole | undefined>(undefined);
  const [page, setPage] = useState(1);
  const search = useDebounced(text);
  const list = useStaffDirectory(search, role, page);
  const totalPages = list.status === "ready" ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;

  return (
    <ScrollView className="flex-1" {...keyboardScroll} refreshControl={pull} contentContainerClassName={cn("mx-auto w-full max-w-[1280px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="Staff"
        description="Admins, receptionists and doctors. New people get an email to set their own password."
        actions={<Button title="Add staff" size="md" icon={<Icon name="plus" size="sm" tone="onAccent" />} onPress={() => router.push(staffPaths.addTeamMember)} />}
      />

      <View className={cn("gap-4", !phone && "flex-row items-end")}>
        <View className="min-w-0 flex-1">
          <Input
            label="Search"
            icon="search"
            placeholder="Name or email"
            value={text}
            onChangeText={(v) => {
              setText(v);
              setPage(1);
            }}
            autoCorrect={false}
            autoCapitalize="none"
          />
        </View>
        <View className="flex-row flex-wrap gap-2 pb-1">
          {FILTERS.map((f) => (
            <Chip
              key={f.label}
              size="sm"
              label={f.label}
              selected={role === f.value}
              onPress={() => {
                setRole(f.value);
                setPage(1);
              }}
            />
          ))}
        </View>
      </View>

      <SectionCard
        title={search.trim() ? "Search results" : "Team"}
        subtitle={list.status === "ready" ? `${list.data.total} ${list.data.total === 1 ? "person" : "people"}` : undefined}
        refreshing={list.refreshing}
      >
        <SectionBody
          section={list}
          isEmpty={(d) => d.items.length === 0}
          empty={
            search.trim() || role
              ? { icon: "search", title: "No one matches", description: "Check the spelling, or choose Everyone." }
              : { icon: "users", title: "No staff yet", description: "Add your first receptionist or doctor." }
          }
          skeleton={
            <PersonRowsSkeleton
              rows={6}
              wide={wide}
              columns={[{ className: "flex-[2]" }, { className: "w-32", badge: true }, { className: "w-28", badge: true }]}
              label="Loading staff"
            />
          }
        >
          {(d) => (
            <>
              <StaffRows rows={d.items} wide={wide} onPress={(m) => router.push(staffPaths.teamMember(m.id))} />
              {totalPages > 1 ? (
                <View className="flex-row items-center justify-between gap-3 border-t border-border px-5 py-3">
                  <Button title="Previous" variant="outline" size="sm" disabled={page <= 1} onPress={() => setPage((p) => p - 1)} />
                  <Text variant="body-sm" tone="secondary">
                    Page {d.page} of {totalPages}
                  </Text>
                  <Button title="Next" variant="outline" size="sm" disabled={page >= totalPages} onPress={() => setPage((p) => p + 1)} />
                </View>
              ) : null}
            </>
          )}
        </SectionBody>
      </SectionCard>
    </ScrollView>
  );
}

function StaffRows({ rows, wide, onPress }: { rows: readonly StaffMember[]; wide: boolean; onPress: (m: StaffMember) => void }) {
  return (
    <View accessibilityRole="list">
      {wide ? (
        <View className="flex-row gap-4 border-b border-border bg-surface-secondary px-5 py-2">
          <Text variant="caption" className="flex-[2] uppercase">Name</Text>
          <Text variant="caption" className="flex-[2] uppercase">Email</Text>
          <Text variant="caption" className="w-32 uppercase">Role</Text>
          <Text variant="caption" className="w-28 uppercase">Status</Text>
          <View className="w-5" />
        </View>
      ) : null}
      {rows.map((m, i) => {
        const status = staffStatus(m);
        return (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            accessibilityLabel={`${m.fullName}, ${ROLE_LABELS[m.role]}, ${status.label}. Open`}
            onPress={() => onPress(m)}
            className={cn(
              "flex-row items-center gap-4 px-5 py-3 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary web:focus-visible:outline-2 web:focus-visible:outline-accent",
              i > 0 && "border-t border-border",
            )}
          >
            <View className={cn("min-w-0 flex-row items-center gap-3", wide ? "flex-[2]" : "flex-1")}>
              <Avatar name={m.fullName} seed={m.id} size="sm" />
              <View className="min-w-0 flex-1">
                <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
                  {m.fullName}
                </Text>
                {!wide ? (
                  <Text variant="caption" numberOfLines={1}>
                    {ROLE_LABELS[m.role]} · {status.label}
                  </Text>
                ) : null}
              </View>
            </View>
            {wide ? (
              <>
                <Text variant="body-sm" numberOfLines={1} className="min-w-0 flex-[2]">
                  {m.email}
                </Text>
                <View className="w-32">
                  <Badge label={ROLE_LABELS[m.role]} />
                </View>
                <View className="w-28">
                  <Badge label={status.label} tone={status.tone} />
                </View>
              </>
            ) : null}
            <Icon name="chevron-right" size="sm" tone="tertiary" />
          </Pressable>
        );
      })}
    </View>
  );
}
