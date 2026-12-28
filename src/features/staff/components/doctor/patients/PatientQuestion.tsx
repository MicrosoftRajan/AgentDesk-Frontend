import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Button, Input, SkeletonText, Text } from "@/shared/components/ui";

import { askAboutPatient } from "../../../api/patient-summary";
import { previousQuestions, QUESTION_MAX, questionProblemText, type PatientAnswer, type SummaryItem } from "../../../lib/patient-summary";

type Turn = { question: string; result: { answer: PatientAnswer } | { problem: string } | null };

/**
 * Plan 99: a doctor's questions about the open patient, under the AI summary. Shown only when the server
 * says questions are available (the local model, development only).
 * An answer is lines of the record, as written, chosen on the server. Questions and answers are held in
 * this component only: closing the panel or opening another patient clears them (the panel is keyed by
 * patient). The app sends earlier questions for "and before that?", never an answer.
 */
export function PatientQuestion({ patientId, renderItem }: { patientId: string; renderItem: (item: SummaryItem, key: number) => React.ReactNode }) {
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const open = useRef(true);
  const waiting = turns.at(-1)?.result === null;
  const question = text.trim();

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false; // ignore a reply that arrives after the panel closes
    };
  }, []);

  const ask = () => {
    if (waiting || question.length < 2) return;
    const previous = previousQuestions(turns.filter((t) => t.result && "answer" in t.result && t.result.answer.kind !== "refused").map((t) => t.question));
    const settle = (result: Turn["result"]) => {
      if (open.current) setTurns((all) => [...all.slice(0, -1), { question, result }]);
    };
    setTurns((all) => [...all, { question, result: null }]);
    setText("");
    askAboutPatient(patientId, question, previous).then(
      ({ answer }) => settle({ answer }),
      (error: unknown) => settle({ problem: questionProblemText(error instanceof ApiError ? error : {}) }),
    );
  };

  return (
    <View className="gap-4 border-t border-border pt-4">
      <Text variant="label" accessibilityRole="header">
        Ask about this record
      </Text>
      {turns.map((turn, i) => (
        <View key={i} className="gap-2" accessibilityLiveRegion="polite">
          <Text variant="body-sm" className="font-inter-medium">
            {turn.question}
          </Text>
          {turn.result === null ? (
            <View accessibilityLabel="Looking in the record" accessibilityState={{ busy: true }}>
              <SkeletonText lines={2} />
            </View>
          ) : "problem" in turn.result ? (
            <Text variant="body-sm" tone="danger">
              {turn.result.problem}
            </Text>
          ) : (
            <>
              <Text variant="body-sm" tone="secondary">
                {turn.result.answer.message}
              </Text>
              {turn.result.answer.items.map(renderItem)}
            </>
          )}
        </View>
      ))}
      <Input
        label="Your question"
        placeholder="Any allergies?"
        value={text}
        onChangeText={setText}
        maxLength={QUESTION_MAX}
        returnKeyType="send"
        onSubmitEditing={ask}
        hint="Lines found by AI. Check them against the record."
      />
      <Button title="Ask" size="sm" className="self-start" disabled={waiting || question.length < 2} onPress={ask} />
    </View>
  );
}
