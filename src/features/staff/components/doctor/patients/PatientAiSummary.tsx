import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { View } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Button, Card, EmptyState, Icon, SkeletonText, Text } from "@/shared/components/ui";

import { requestPatientSummary } from "../../../api/patient-summary";
import {
  citationLabel,
  coverageLine,
  generatedAtLabel,
  SUMMARY_PROBLEM_TEXT,
  SUMMARY_SECTION_ORDER,
  SUMMARY_SECTION_TITLES,
  summaryProblem,
  type PatientSummaryResponse,
  type SummaryItem,
  type SummaryProblem,
} from "../../../lib/patient-summary";
import { PatientQuestion } from "./PatientQuestion";

type State =
  | { status: "loading" }
  | { status: "ready"; data: PatientSummaryResponse }
  | { status: "problem"; problem: SummaryProblem };

/**
 * Plan 39e: the doctor's read-only "Ask AI" summary of one patient they care for.
 * The server checks access, picks the data, asks the AI and audits the request; this panel only
 * shows the result. It is kept in memory while open and never stored on the device. Each item
 * shows where it came from (a visit date or the medical notes). The AI can't change records.
 * When the server has no AI configured, the panel says the feature is pending — there is no
 * placeholder summary.
 */
export function PatientAiSummary({
  patientId,
  onClose,
  load: loadSummary,
  title = "AI summary",
  subtitle = "Read-only. Summarises your record of this patient; it never changes it.",
}: {
  patientId: string;
  onClose: () => void;
  /* Where the summary comes from. Defaults to the server. Another source (and its labels) can be
  passed in by the caller, so this file only shows what it's given. */
  load?: (patientId: string) => Promise<PatientSummaryResponse>;
  title?: string;
  subtitle?: string;
}) {
  const [state, setState] = useState<State>({ status: "loading" });
  // Plan 99: stays on once the server has offered questions for this patient.
  const [questions, setQuestions] = useState(false);
  const latest = useRef(0);
  // Held in a ref so a caller passing a new function each render doesn't trigger new requests.
  const loaderRef = useRef(loadSummary);
  // Plan 77: updated after every commit (not during render); layout effects run before the load effect below.
  useLayoutEffect(() => {
    loaderRef.current = loadSummary;
  });

  // Plan 77: a different patient shows loading while rendering; the effect below only requests.
  const [prevPatientId, setPrevPatientId] = useState(patientId);
  if (patientId !== prevPatientId) {
    setPrevPatientId(patientId);
    setQuestions(false);
    setState({ status: "loading" });
  }

  // Every state update here happens after the request settles, never synchronously.
  const request = useCallback(() => {
    const ticket = ++latest.current;
    (loaderRef.current ?? requestPatientSummary)(patientId).then(
      (data) => {
        if (latest.current !== ticket) return;
        setState({ status: "ready", data });
        setQuestions(data.questions === true);
      },
      (error: unknown) => {
        if (latest.current !== ticket) return;
        const e = error instanceof ApiError ? error : { status: 0, code: "UNKNOWN" };
        setState({ status: "problem", problem: summaryProblem(e) });
      },
    );
  }, [patientId]);

  // Try again and Regenerate: show loading, then request.
  const load = useCallback(() => {
    setState({ status: "loading" });
    request();
  }, [request]);

  useEffect(() => {
    request();
    return () => {
      latest.current += 1; // ignore a reply that arrives after the panel closes
    };
  }, [request]);

  return (
    <Card tone="outline" padding="none" className="min-w-0" accessibilityLabel={title}>
      <View className="flex-row items-center gap-2 border-b border-border px-5 py-4">
        <Icon name="ai" size="sm" tone="accent" />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="label" accessibilityRole="header">
            {title}
          </Text>
          <Text variant="caption">{subtitle}</Text>
        </View>
        <Button title="Close" variant="text" size="sm" onPress={onClose} />
      </View>

      {state.status === "loading" ? (
        <View className="gap-4 p-5" accessibilityLabel="Creating the summary" accessibilityState={{ busy: true }}>
          <SkeletonText lines={3} />
          <SkeletonText lines={2} />
        </View>
      ) : state.status === "problem" ? (
        <EmptyState
          icon={state.problem === "unavailable" ? "clock" : "alert"}
          title={SUMMARY_PROBLEM_TEXT[state.problem].title}
          description={SUMMARY_PROBLEM_TEXT[state.problem].description}
          action={SUMMARY_PROBLEM_TEXT[state.problem].retry ? <Button title="Try again" size="md" variant="outline" onPress={load} /> : undefined}
        />
      ) : (
        <Ready data={state.data} onRegenerate={load} />
      )}
      {/* Outside Ready, so Regenerate keeps the questions. */}
      {questions ? (
        <View className="px-5 pb-5">
          <PatientQuestion key={patientId} patientId={patientId} renderItem={(item, key) => <Item key={key} item={item} />} />
        </View>
      ) : null}
    </Card>
  );
}

function Ready({ data, onRegenerate }: { data: PatientSummaryResponse; onRegenerate: () => void }) {
  const { summary, notice } = data;
  return (
    <View className="gap-5 p-5">
      <View className="flex-row items-start gap-2 rounded-lg bg-warning-soft p-3 native:corner-squircle">
        <Icon name="info" size="sm" tone="warning" />
        <Text variant="body-sm" className="min-w-0 flex-1">
          {notice}. It doesn&apos;t diagnose or prescribe.
        </Text>
      </View>

      {SUMMARY_SECTION_ORDER.map((section) => (
        <View key={section} className="gap-2">
          <Text variant="label" accessibilityRole="header">
            {SUMMARY_SECTION_TITLES[section]}
          </Text>
          {summary.sections[section].length === 0 ? (
            <Text variant="body-sm" tone="tertiary">
              Nothing recorded.
            </Text>
          ) : (
            summary.sections[section].map((item, i) => <Item key={i} item={item} />)
          )}
        </View>
      ))}

      <View className="gap-3 border-t border-border pt-4">
        <Text variant="caption">
          {coverageLine(summary.coverage)} {generatedAtLabel(summary.generatedAt)}.
        </Text>
        <Button title="Regenerate" variant="outline" size="sm" className="self-start" onPress={onRegenerate} />
      </View>
    </View>
  );
}

function Item({ item }: { item: SummaryItem }) {
  return (
    <View className="flex-row gap-2">
      <Text variant="body-sm" tone="secondary">
        •
      </Text>
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="body-sm">{item.text}</Text>
        <Text variant="caption" tone="tertiary">
          {item.origin === "record" ? "From AgentDesk" : `Source: ${item.sources.map(citationLabel).join(", ")}`}
        </Text>
      </View>
    </View>
  );
}
