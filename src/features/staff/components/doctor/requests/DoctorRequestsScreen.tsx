import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Button, Chip, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";

import { layoutFor } from "../../../../patients/lib/layout";
import type { ChangeRequestStatus } from "../../../api/change-requests";
import { useChangeRequestsPage } from "../../../hooks/useChangeRequests";
import { CHANGE_REQUEST_STATUSES, STATUS_LABEL } from "../../../lib/change-requests";
import { clinicDay } from "../../../lib/dashboard";
import { doctorPaths } from "../../../paths";
import { ChangeRequestRow } from "../../change-requests/ChangeRequestParts";
import { PageHeader } from "../../PageHeader";
import { SectionBody, SectionCard } from "../../SectionCard";
import { RequestRowsSkeleton } from "../../skeletons/ListRowsSkeleton";

/**
 * Plan 55c: the doctor's own "can't attend" requests (the server returns only theirs). Read-only
 * here; a new one starts from a visit. Refreshes live.
 */
export function DoctorRequestsScreen({ initialStatus }: { initialStatus: ChangeRequestStatus | null }) {
  const pull = usePullToRefresh();
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const [status, setStatus] = useState<ChangeRequestStatus | null>(initialStatus);
  const [page, setPage] = useState(1);
  const list = useChangeRequestsPage({ status: status ?? undefined, page });
  const today = clinicDay(new Date()).today;

  const pick = (next: ChangeRequestStatus | null) => {
    setStatus(next);
    setPage(1);
  };

  return (
    <ScrollView className="flex-1" refreshControl={pull} contentContainerClassName={cn("mx-auto w-full max-w-[1080px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="My requests"
        description="Visits you can't attend. An admin proposes another doctor or time, and the patient decides."
      />

      <View className="flex-row flex-wrap gap-2">
        <Chip size="sm" label="All" selected={status === null} onPress={() => pick(null)} />
        {CHANGE_REQUEST_STATUSES.map((s) => (
          <Chip key={s} size="sm" label={STATUS_LABEL[s]} selected={status === s} onPress={() => pick(s)} />
        ))}
      </View>

      <SectionCard
        title="Requests"
        subtitle={list.status === "ready" ? `${list.data.pagination.total} ${list.data.pagination.total === 1 ? "request" : "requests"}` : undefined}
        refreshing={list.refreshing}
      >
        <SectionBody
          section={list}
          isEmpty={(d) => d.requests.length === 0}
          empty={{
            icon: "calendar-sync",
            title: "No requests",
            description: "To tell the clinic you can't attend, open the visit and choose “Can't attend this visit”.",
          }}
          skeleton={<RequestRowsSkeleton rows={5} />}
        >
          {(d) => (
            <>
              {d.requests.map((r) => (
                <ChangeRequestRow key={r.id} row={r} today={today} onPress={() => router.push(doctorPaths.request(r.id))} />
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
