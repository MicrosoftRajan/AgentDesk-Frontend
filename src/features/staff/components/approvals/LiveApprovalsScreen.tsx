import { ScrollView, useWindowDimensions } from "react-native";

import { Card } from "@/shared/components/ui";
import type { RemoteError } from "@/shared/hooks/useRemoteData";
import { cn } from "@/shared/lib/cn";

import { clinicNow, formatTime } from "../../../patients/lib/clinic-time";
import { layoutFor } from "../../../patients/lib/layout";
import { approveCard, rejectCard } from "../../api/ai-actions";
import { useApprovalCard, useApprovalCards } from "../../hooks/useApprovalCards";
import { useNow } from "../../hooks/useNow";
import { KIND_LABELS, type ApprovalFilter } from "../../lib/approvals";
import { cardHistory, cardRefusal, cardToRequestView, countTotal, filterCards, recentCardHistory } from "../../lib/approvals-live";
import type { FrontDeskRole } from "../../nav";
import { MyRequestsView } from "../requests/MyRequestsView";
import { SectionError } from "../SectionCard";
import { DetailScreenSkeleton } from "../skeletons/DetailScreenSkeleton";
import { RequestRowsSkeleton } from "../skeletons/ListRowsSkeleton";
import { ApprovalDetailView, RequestNotFound } from "./ApprovalDetailView";
import { ApprovalsUnavailable, ApprovalsView } from "./ApprovalsView";

/* Plan 70e §4: Approvals (admin), My requests (receptionist) and one request, on real approval cards
from `/api/v1/ai/actions`. Same layouts as the sample screens (ApprovalsView, MyRequestsView,
ApprovalDetailView), without the sample banner. The server scopes every read and checks every
decision; nothing here reads the sample store. FrontDeskRoutes picks these only when demo mode is
off and the app switch (EXPO_PUBLIC_AI_ASSISTANT=1) is on. */

function usePad(width: number) {
  return cn("mx-auto w-full max-w-[1200px] gap-6 pb-safe", layoutFor(width).nav === "tabs" ? "p-4" : "p-8");
}

/** Loading and failure for the list screens. Without migration 011 the server says 503: "not available". */
function ListState({ error, onRetry, title }: { error: RemoteError | null; onRetry: () => void; title: string }) {
  const pad = usePad(useWindowDimensions().width);
  if (error?.code === "AI_UNAVAILABLE") return <ApprovalsUnavailable title={title} />;
  return (
    <ScrollView className="flex-1" contentContainerClassName={pad}>
      <Card tone="outline" padding="none">
        {error ? <SectionError error={error} onRetry={onRetry} /> : <RequestRowsSkeleton rows={6} />}
      </Card>
    </ScrollView>
  );
}

export function LiveApprovalsScreen({ filter }: { filter: ApprovalFilter }) {
  const list = useApprovalCards();
  const now = useNow(30_000);
  if (list.status !== "ready") return <ListState error={list.error} onRetry={list.reload} title="Approvals" />;

  const { actions, counts } = list.data;
  const titles = new Map(actions.map((c) => [c.id, `${KIND_LABELS[c.action]} · ${c.patient?.name ?? "Unknown patient"}`]));
  return (
    <ApprovalsView
      filter={filter}
      today={clinicNow(now).date}
      stats={counts}
      rows={filterCards(actions, filter, now).map((c) => cardToRequestView(c, true, now))}
      history={recentCardHistory(actions, now).map((entry) => ({ entry, title: titles.get(entry.requestId) }))}
      sample={false}
    />
  );
}

export function LiveMyRequestsScreen({ filter }: { filter: ApprovalFilter }) {
  const list = useApprovalCards();
  const now = useNow(30_000);
  if (list.status !== "ready") return <ListState error={list.error} onRetry={list.reload} title="Requests" />;

  const { actions, counts } = list.data;
  return (
    <MyRequestsView
      filter={filter}
      today={clinicNow(now).date}
      counts={{ ...counts, total: countTotal(counts) }}
      rows={filterCards(actions, filter, now).map((c) => cardToRequestView(c, false, now))}
      onNewRequest={null}
      sample={false}
    />
  );
}

export function LiveApprovalDetailScreen({ id, role }: { id: string; role: FrontDeskRole }) {
  const card = useApprovalCard(id);
  const now = useNow(15_000);
  const { width } = useWindowDimensions();
  const pad = cn("mx-auto w-full max-w-[960px] gap-6 pb-safe", layoutFor(width).nav === "tabs" ? "p-4" : "p-8");

  if (card.status === "loading") return <DetailScreenSkeleton pad={pad} variant="request" label="Loading request" />;
  if (card.status === "error") {
    if (card.error.code === "ACTION_NOT_FOUND" || card.error.code === "VALIDATION_ERROR") {
      return <RequestNotFound role={role} description="It may have been removed, or the link is wrong." />;
    }
    if (card.error.code === "AI_UNAVAILABLE") return <ApprovalsUnavailable title={role === "admin" ? "Approvals" : "Requests"} />;
    return (
      <ScrollView contentContainerClassName={pad}>
        <Card tone="outline" padding="none">
          <SectionError error={card.error} onRetry={card.reload} />
        </Card>
      </ScrollView>
    );
  }

  const c = card.data;
  const decide = async (kind: "approve" | "reject", note: string): Promise<string | null> => {
    try {
      if (kind === "approve") await approveCard(c.id);
      // The server takes one line without control characters.
      else await rejectCard(c.id, note.replace(/\p{Cc}+/gu, " ").replace(/\s+/g, " ").trim() || undefined);
      card.refresh();
      return null;
    } catch (error) {
      // The card may have changed meanwhile (decided by someone else, expired): show its latest state too.
      card.refresh();
      return cardRefusal(error as { code?: string; alternatives?: { startTime: string }[] }, formatTime);
    }
  };

  return (
    <ApprovalDetailView
      view={cardToRequestView(c, role === "admin", now)}
      role={role}
      today={clinicNow(now).date}
      history={cardHistory(c, now).map((entry) => ({ entry }))}
      visitReason={c.action === "book" ? (c.reason ?? "Not given") : null}
      onDecide={decide}
      sample={false}
    />
  );
}
