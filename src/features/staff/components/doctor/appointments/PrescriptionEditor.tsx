import { useMemo, useState } from "react";
import { View, useWindowDimensions } from "react-native";

import { Badge, Button, Card, Icon, IconButton, Input, Text, useToast } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { layoutFor } from "../../../../patients/lib/layout";
import {
  DRAFT_LABEL,
  emptyRow,
  FIELD_LABELS,
  hasErrors,
  isDirty,
  MAX_MEDICINES,
  savedAtLabel,
  toDraft,
  toPayload,
  validateDraft,
  type DraftField,
  type DraftRow,
  type Medicine,
} from "../../../lib/prescriptions";

/**
 * The Prescription card on a visit (plan 48c). Shared by the real visit screen and the sample one.
 *
 * Draft vs saved: `rows` is the draft and lives in the parent screen's memory only (never on the
 * device). null means "showing what is saved". The badge says "Draft — not saved" while the draft
 * differs from the saved list. Only Save sends it, and only a successful save clears the draft. The
 * parent shows the unsaved-changes warnings from the same `rows`.
 */
export function PrescriptionEditor({
  saved,
  savedAt,
  canEdit,
  rows,
  onRowsChange,
  onSave,
  today,
  labels = DEFAULT_LABELS,
}: {
  saved: readonly Medicine[] | null;
  /** When it was last saved (ISO), or null if never. */
  savedAt: string | null;
  canEdit: boolean;
  rows: DraftRow[] | null;
  onRowsChange: (rows: DraftRow[] | null) => void;
  /** Resolves to an error message to show, or null on success. */
  onSave: (medicines: Medicine[]) => Promise<string | null>;
  /** Clinic date, for the "Last saved" label. */
  today: string;
  /** The sample screen passes its own labelled texts, so they stay out of production bundles. */
  labels?: EditorLabels;
}) {
  const toast = useToast();
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const [busy, setBusy] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Stable rows (and React keys) for the saved list, so a re-render never remounts the inputs.
  const fromSaved = useMemo(() => toDraft(saved), [saved]);
  const shown = rows ?? fromSaved;
  const dirty = isDirty(rows, saved);
  const validation = validateDraft(shown);
  const status = dirty
    ? { label: DRAFT_LABEL, tone: "warning" as const }
    : savedAt
      ? { label: "Saved", tone: "success" as const }
      : { label: "Not saved yet", tone: "neutral" as const };

  const change = (key: string, field: DraftField, value: string) => {
    setError(null);
    onRowsChange(shown.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  };
  const remove = (key: string) => {
    const next = shown.filter((r) => r.key !== key);
    onRowsChange(next.length > 0 ? next : [emptyRow()]);
  };

  const save = async () => {
    setShowErrors(true);
    if (hasErrors(validation)) return;
    setBusy(true);
    setError(null);
    const failure = await onSave(toPayload(shown));
    setBusy(false);
    if (failure) {
      setError(failure);
      return;
    }
    setShowErrors(false);
    onRowsChange(null);
    toast({ message: labels.saved, tone: "success" });
  };

  return (
    <Card tone="outline" padding="lg" className="gap-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="label">{labels.title}</Text>
          <Text variant="body-sm" tone="secondary">
            {canEdit
              ? "Write each medicine, then save. The patient sees it only after you save."
              : "This prescription can no longer be changed."}
          </Text>
          {savedAt && !dirty ? <Text variant="caption">Last saved {savedAtLabel(savedAt, today)}</Text> : null}
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>

      {!canEdit ? (
        saved && saved.length > 0 ? (
          <MedicineList medicines={saved} />
        ) : (
          <Text variant="body-sm" tone="secondary">
            {savedAt ? "No medicines were prescribed at this visit." : "No prescription was saved for this visit."}
          </Text>
        )
      ) : (
        <>
          {shown.map((row, i) => {
            const e = showErrors ? (validation.errors[row.key] ?? {}) : {};
            return (
              <View key={row.key} className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
                <View className="flex-row items-center justify-between gap-3">
                  <Text variant="label">Medicine {i + 1}</Text>
                  <IconButton
                    accessibilityLabel={`Remove medicine ${i + 1}`}
                    icon={<Icon name="close" size="sm" tone="secondary" />}
                    variant="ghost"
                    size="sm"
                    onPress={() => remove(row.key)}
                  />
                </View>
                <View className={cn("gap-3", phone ? "" : "flex-row")}>
                  <FieldInput row={row} field="medicine" error={e.medicine} onChange={change} className={phone ? undefined : "flex-[2]"} />
                  <FieldInput row={row} field="dose" error={e.dose} onChange={change} className={phone ? undefined : "flex-1"} />
                </View>
                <View className={cn("gap-3", phone ? "" : "flex-row")}>
                  <FieldInput row={row} field="frequency" error={e.frequency} onChange={change} className={phone ? undefined : "flex-1"} />
                  <FieldInput row={row} field="duration" error={e.duration} onChange={change} className={phone ? undefined : "flex-1"} />
                </View>
                <FieldInput row={row} field="instructions" error={e.instructions} onChange={change} />
              </View>
            );
          })}

          {showErrors && validation.tooMany ? (
            <Text variant="body-sm" tone="danger">
              Up to {MAX_MEDICINES} medicines per prescription.
            </Text>
          ) : null}
          {error ? (
            <View accessibilityRole="alert" className="flex-row gap-3 rounded-lg border border-danger bg-danger-soft p-4 native:corner-squircle">
              <Icon name="alert" tone="danger" />
              <Text variant="body-sm" className="flex-1">
                {error}
              </Text>
            </View>
          ) : null}

          <View className={cn("gap-3", phone ? "" : "flex-row items-center")}>
            <Button
              title="Add medicine"
              variant="outline"
              size="md"
              disabled={shown.length >= MAX_MEDICINES || busy}
              onPress={() => onRowsChange([...shown, emptyRow()])}
            />
            <Button
              title={busy ? "Saving…" : labels.save}
              size="md"
              disabled={!dirty || busy}
              onPress={() => void save()}
            />
            {dirty ? (
              <Button
                title="Discard changes"
                variant="text"
                size="md"
                disabled={busy}
                onPress={() => {
                  setShowErrors(false);
                  setError(null);
                  onRowsChange(null);
                }}
              />
            ) : null}
          </View>
        </>
      )}
    </Card>
  );
}

export type EditorLabels = { title: string; save: string; saved: string };
const DEFAULT_LABELS: EditorLabels = { title: "Prescription", save: "Save prescription", saved: "Prescription saved" };

function FieldInput({
  row,
  field,
  error,
  onChange,
  className,
}: {
  row: DraftRow;
  field: DraftField;
  error?: string;
  onChange: (key: string, field: DraftField, value: string) => void;
  className?: string;
}) {
  return (
    <Input
      label={FIELD_LABELS[field]}
      value={row[field]}
      error={error}
      maxLength={field === "instructions" ? 500 : 120}
      autoCapitalize="sentences"
      autoCorrect={false}
      onChangeText={(v) => onChange(row.key, field, v)}
      className={className}
    />
  );
}

/** Read-only medicines (saved prescriptions, the record's earlier ones). */
export function MedicineList({ medicines }: { medicines: readonly Medicine[] }) {
  return (
    <View accessibilityRole="list" className="gap-2">
      {medicines.map((m, i) => (
        <View key={i} className="gap-0.5 rounded-lg bg-canvas-subtle p-3 native:corner-squircle">
          <Text variant="body-sm" className="font-inter-medium">
            {m.medicine} · {m.dose}
          </Text>
          <Text variant="caption">
            {m.frequency} · {m.duration}
            {m.instructions ? ` · ${m.instructions}` : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}
