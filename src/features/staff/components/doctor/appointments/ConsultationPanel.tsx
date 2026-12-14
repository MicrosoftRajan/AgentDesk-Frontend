import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Badge, Button, Card, Skeleton, Text, Textarea, useToast } from "@/shared/components/ui";

import { saveMedicalNotes } from "../../../api/consultation";
import { saveVisitPrescription, type VisitPrescription } from "../../../api/prescriptions";
import { EARLIER_PRESCRIPTIONS, RECENT_VISITS, useConsultation } from "../../../hooks/useConsultation";
import { ageLabel, GENDER_LABELS } from "../../../lib/patients";
import { NOTES_MAX, notesDirty, type NotesDraft, type PrescriptionDraft, type SavedPrescription } from "../../../lib/prescriptions";
import { formatVisit } from "../../../../patients/lib/clinic-time";
import { doctorPaths } from "../../../paths";
import { SectionBody, SectionCard, SectionError } from "../../SectionCard";
import { VisitRowsSkeleton } from "../../skeletons/ListRowsSkeleton";
import { PatientRecordsSection } from "../patients/PatientRecordsSection";
import { VisitRows } from "../patients/VisitRows";
import { MedicineList, PrescriptionEditor } from "./PrescriptionEditor";

/**
 * Plan 48c: what opens on a real visit once the consultation has started. The Medical record card
 * (age, gender, medical notes, recent visits with this doctor, earlier prescriptions from this doctor),
 * the patient's uploaded medical records (plan 49d, read-only) and the Prescription card. Medical notes appear here only (plan 48, Q1); the doctor may edit them.
 *
 * The drafts (prescription rows and notes text) are owned by the parent screen, so a reload of the
 * appointment never wipes them and the parent can warn before leaving or completing.
 */
export function ConsultationPanel({
  appointmentId,
  patientId,
  today,
  draft,
  onDraftChange,
  notesDraft,
  onNotesDraftChange,
  onConfirmLeave,
}: {
  appointmentId: string;
  patientId: string;
  today: string;
  draft: PrescriptionDraft;
  onDraftChange: (update: (prev: PrescriptionDraft) => PrescriptionDraft) => void;
  notesDraft: NotesDraft;
  onNotesDraftChange: (draft: NotesDraft) => void;
  /** Leaving this screen from a link inside the cards goes through the unsaved-changes check. */
  onConfirmLeave: (go: () => void) => void;
}) {
  const { sections, reload } = useConsultation(appointmentId, patientId);
  const { prescription, patient, visits, earlier } = sections;
  /* The latest known prescription: from the section, or straight from a save's response. The card
  keeps showing it while the section refreshes, so a refresh never blanks the card or flashes the old list. */
  const [latest, setLatest] = useState<VisitPrescription | null>(null);
  // Plan 77: copied while rendering when new ready data arrives (not in an effect).
  const readyData = prescription.status === "ready" ? prescription.data : null;
  const [prevReadyData, setPrevReadyData] = useState(readyData);
  if (readyData !== prevReadyData) {
    setPrevReadyData(readyData);
    if (prescription.status === "ready") setLatest(prescription.data);
  }

  const save = async (medicines: SavedPrescription["medicines"]) => {
    try {
      setLatest(await saveVisitPrescription(appointmentId, medicines));
      reload(["earlier"]);
      return null;
    } catch (e) {
      // The server's refusal says why (e.g. the visit was completed on an earlier day).
      if (e instanceof ApiError) {
        reload(["prescription"]);
        return e.message;
      }
      return "Couldn't save the prescription. Your draft is still here; try again.";
    }
  };

  const openVisit = (id: string) => onConfirmLeave(() => router.push(doctorPaths.appointment(id)));

  return (
    <>
      <MedicalRecordCard
        patient={patient}
        today={today}
        notesDraft={notesDraft}
        onNotesDraftChange={onNotesDraftChange}
        onNotesSaved={() => reload(["patient"])}
      />

      {/* Plan 49d: the files this patient uploaded, read-only, right under their medical record. */}
      <PatientRecordsSection patientId={patientId} today={today} />

      <SectionCard title="Recent visits with you" subtitle="Newest first">
        <SectionBody
          section={visits}
          isEmpty={(d) => d.appointments.filter((v) => v.id !== appointmentId).length === 0}
          empty={{ icon: "appointment", title: "No earlier visits", description: "This is their first visit with you." }}
          skeleton={<VisitRowsSkeleton label="Loading recent visits" />}
        >
          {(d) => <VisitRows rows={d.appointments.filter((v) => v.id !== appointmentId).slice(0, RECENT_VISITS)} today={today} onOpen={openVisit} />}
        </SectionBody>
      </SectionCard>

      <SectionCard title="Earlier prescriptions from you" subtitle="Newest first">
        <SectionBody
          section={earlier}
          isEmpty={(d) => d.prescriptions.filter((p) => p.appointmentId !== appointmentId).length === 0}
          empty={{ icon: "prescription", title: "No earlier prescriptions", description: "Prescriptions you save at their visits appear here." }}
        >
          {(d) => (
            <View className="gap-4 p-5">
              {d.prescriptions
                .filter((p) => p.appointmentId !== appointmentId)
                .slice(0, EARLIER_PRESCRIPTIONS)
                .map((p) => (
                  <View key={p.appointmentId} className="gap-2">
                    <Text variant="body-sm" className="font-inter-medium">
                      {formatVisit(p.visit.date, p.visit.startTime, today)}
                    </Text>
                    {p.medicines.length > 0 ? (
                      <MedicineList medicines={p.medicines} />
                    ) : (
                      <Text variant="caption">No medicines prescribed.</Text>
                    )}
                  </View>
                ))}
            </View>
          )}
        </SectionBody>
      </SectionCard>

      {latest === null ? (
        prescription.status === "error" ? (
          <Card tone="outline" padding="none">
            <SectionError error={prescription.error} onRetry={prescription.reload} />
          </Card>
        ) : (
          <Skeleton className="h-48 w-full rounded-xl" />
        )
      ) : (
        <PrescriptionEditor
          saved={latest.prescription?.medicines ?? null}
          savedAt={latest.prescription?.savedAt ?? null}
          canEdit={latest.canEdit === true}
          rows={draft?.rows ?? null}
          onRowsChange={(rows) => {
            const saved = latest.prescription?.medicines ?? null;
            // The draft remembers the saved list it started from, so the screen can tell if it changed.
            onDraftChange((prev) => (rows === null ? null : { rows, base: prev?.base ?? saved }));
          }}
          onSave={save}
          today={today}
        />
      )}
    </>
  );
}

function MedicalRecordCard({
  patient,
  today,
  notesDraft,
  onNotesDraftChange,
  onNotesSaved,
}: {
  patient: ReturnType<typeof useConsultation>["sections"]["patient"];
  today: string;
  notesDraft: NotesDraft;
  onNotesDraftChange: (draft: NotesDraft) => void;
  onNotesSaved: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (patient.status === "loading") return <Skeleton className="h-40 w-full rounded-xl" />;
  if (patient.status === "error") {
    return (
      <Card tone="outline" padding="none">
        <SectionError error={patient.error} onRetry={patient.reload} />
      </Card>
    );
  }
  const p = patient.data;
  const editing = notesDraft !== null;
  const dirty = notesDirty(notesDraft);

  const save = async () => {
    if (notesDraft === null) return;
    setBusy(true);
    setError(null);
    try {
      await saveMedicalNotes(p.id, notesDraft.text);
      onNotesDraftChange(null);
      onNotesSaved();
      toast({ message: "Medical notes saved", tone: "success" });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save the notes. Your text is still here; try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card tone="outline" padding="lg" className="gap-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="label">Medical record</Text>
          <Text variant="body-sm" tone="secondary">
            {ageLabel(p.dateOfBirth, today)}
            {p.gender ? ` · ${GENDER_LABELS[p.gender]}` : ""}
          </Text>
        </View>
        {dirty ? <Badge label="Notes not saved" tone="warning" /> : null}
      </View>

      {editing ? (
        <View className="gap-3">
          <Textarea
            label="Medical notes"
            value={notesDraft.text}
            maxLength={NOTES_MAX}
            showCount
            onChangeText={(text) => onNotesDraftChange({ text, original: notesDraft.original })}
            hint="Only doctors caring for this patient can see these. Patients never see them."
          />
          {error ? (
            <Text accessibilityRole="alert" variant="body-sm" tone="danger">
              {error}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap gap-3">
            <Button title={busy ? "Saving…" : "Save notes"} size="md" disabled={!dirty || busy} onPress={() => void save()} />
            <Button
              title="Cancel"
              variant="text"
              size="md"
              disabled={busy}
              onPress={() => {
                setError(null);
                onNotesDraftChange(null);
              }}
            />
          </View>
        </View>
      ) : (
        <View className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
          <Text variant="caption">Medical notes</Text>
          <Text variant="body-sm" tone={p.medicalNotes ? "default" : "secondary"}>
            {p.medicalNotes ?? "No medical notes recorded."}
          </Text>
          <Button
            title={p.medicalNotes ? "Edit notes" : "Add notes"}
            variant="text"
            size="sm"
            className="self-start"
            onPress={() => onNotesDraftChange({ text: p.medicalNotes ?? "", original: p.medicalNotes })}
          />
        </View>
      )}
    </Card>
  );
}
