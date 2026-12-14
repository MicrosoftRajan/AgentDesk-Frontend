import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Button, Chip, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";

import { layoutFor } from "../../../patients/lib/layout";
import type { ChangeRequestStatus } from "../../api/change-requests";
import { useChangeRequestsPage } from "../../hooks/useChangeRequests";
import { CHANGE_REQUEST_STATUSES, STATUS_LABEL } from "../../lib/change-requests";
import { clinicDay } from "../../lib/dashboard";
import { staffPaths } from "../../paths";
import { FilterRow } from "../appointments/AppointmentsScreen";
import { PageHeader } from "../PageHeader";
import { SectionBody, SectionCard } from "../SectionCard";
import { RequestRowsSkeleton } from "../skeletons/ListRowsSkeleton";
import { ChangeRequestRow } from "./ChangeRequestParts";

/**
 * Plan 55c: doctors' "can't attend" requests, for admins (real API). The server sorts open
 * emergencies first, then newest. Refreshes live.
 */
export function ChangeRequestsScreen({ initialStatus }: { initialStatus: ChangeRequestStatus | null }) {
  const pull = usePullToRefresh();
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const [status, setStatus] = useState<ChangeRequestStatus | null>(initialStatus);
  const [emergency, setEmergency] = useState(false);
  const [page, setPage] = useState(1);
  const list = useChangeRequestsPage({ status: status ?? undefined, emergency: emergency ? true : undefined, page });
  const today = clinicDay(new Date()).today;

  return (
    <ScrollView className="flex-1" refreshControl={pull} contentContainerClassName={cn("mx-auto w-full max-w-[1280px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="Visit changes"
        description="Doctors who can't attend a visit. Propose another doctor or time; the patient decides."
      />

      <View className="gap-5">
        <FilterRow label="Status">
          <Chip
            size="sm"
            label="All"
            selected={status === null}
            onPress={() => {
              setStatus(null);
              setPage(1);
            }}
          />
          {CHANGE_REQUEST_STATUSES.map((s) => (
            <Chip
              key={s}
              size="sm"
              label={STATUS_LABEL[s]}
              selected={status === s}
              onPress={() => {
                setStatus(s);
                setPage(1);
              }}
            />
          ))}
        </FilterRow>
        <FilterRow label="Urgency">
          <Chip
            size="sm"
            label="Emergencies only"
            selected={emergency}
            onPress={() => {
              setEmergency(!emergency);
              setPage(1);
            }}
          />
        </FilterRow>
      </View>

      <SectionCard
        title="Requests"
        subtitle={list.status === "ready" ? `${list.data.pagination.total} ${list.data.pagination.total === 1 ? "request" : "requests"}` : undefined}
        refreshing={list.refreshing}
      >
        <SectionBody
          section={list}
          isEmpty={(d) => d.requests.length === 0}
          empty={{ icon: "calendar-sync", title: "No requests", description: "When a doctor can't attend a visit, the request appears here." }}
          skeleton={<RequestRowsSkeleton rows={6} />}
        >
          {(d) => (
            <>
              {d.requests.map((r) => (
                <ChangeRequestRow key={r.id} row={r} today={today} showDoctor onPress={() => router.push(staffPaths.visitChange(r.id))} />
              ))}
              {d.pagination.totalPages > 1 ? (
                <View className="flex-row items-center justify-between gap-3 border-t border-border px-5 py-3">
                  <Button title="Previous" variant="outline" size="sm" disabled={page <= 1} onPress={() => setPage(page - 1)} />
                  <Text variant="body-sm" tone="secondary">
                    Page {d.pagination.page} of {d.pagination.totalPages}
                  </Text>
                  <Button
                    title="Next"
                    variant="outline"
                    size="sm"
                    disabled={page >= d.pagination.totalPages}
                    onPress={() => setPage(page + 1)}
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
