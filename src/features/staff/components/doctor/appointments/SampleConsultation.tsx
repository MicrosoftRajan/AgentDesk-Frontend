import { View } from "react-native";

import { Badge, Card, Text } from "@/shared/components/ui";

import { formatVisit } from "../../../../patients/lib/clinic-time";
import { doctorDemo } from "../../../demo";
import type { SampleVisit, StaffDemoState } from "../../../demo/types";
import { sampleSelfDoctorId } from "../../../hooks/useDoctorDemo";
import { ageLabel } from "../../../lib/patients";
import { consultationPhase, type PrescriptionDraft } from "../../../lib/prescriptions";
import { SectionCard } from "../../SectionCard";
import { SampleRecordsSection } from "../patients/PatientRecordsSection";
import { VisitRows } from "../patients/VisitRows";
import { MedicineList, PrescriptionEditor } from "./PrescriptionEditor";

/**
 * Plan 48c (Q4), development demo mode only: the sample consultation. The same cards as a real visit,
 * labelled "(Sample)", reading and writing only the in-memory Doctor sample store. Nothing is sent to
 * the server or stored on the device, and no real patient ever sees it. Sample patients have no
 * medical notes by design, so the record says so instead of showing an editor.
 */
export function SampleConsultation({
  state,
  visit,
  today,
  draft,
  onDraftChange,
  onOpenVisit,
}: {
  state: StaffDemoState;
  visit: SampleVisit;
  today: string;
  draft: PrescriptionDraft;
  onDraftChange: (update: (prev: PrescriptionDraft) => PrescriptionDraft) => void;
  onOpenVisit: (id: string) => void;
}) {
  const patient = state.patients.find((p) => p.id === visit.patientId);
  const saved = state.prescriptions?.[visit.id] ?? null;
  const others = state.visits
    .filter((v) => v.patientId === visit.patientId && v.doctorId === visit.doctorId && v.id !== visit.id && v.date <= today)
    .sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime));
  const earlier = others.filter((v) => state.prescriptions?.[v.id]);

  const save = async (medicines: Parameters<NonNullable<ReturnType<typeof doctorDemo>>["doctorSavePrescription"]>[2]) => {
    const store = doctorDemo();
    if (!store) return "Sample data isn't available.";
    const result = store.doctorSavePrescription(visit.id, sampleSelfDoctorId(state), medicines);
    return result.ok ? null : result.message;
  };

  return (
    <>
      <Card tone="outline" padding="lg" className="gap-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1 gap-1">
            <Text variant="label">Medical record (Sample)</Text>
            <Text variant="body-sm" tone="secondary">
              {patient ? ageLabel(patient.dateOfBirth, today) : "Sample patient"}
            </Text>
          </View>
          <Badge label="Sample" tone="neutral" />
        </View>
        <View className="gap-1 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
          <Text variant="caption">Medical notes</Text>
          <Text variant="body-sm" tone="secondary">
            Sample patients have no medical notes. On a real visit, the patient&apos;s notes appear here and you can edit them.
          </Text>
        </View>
      </Card>

      <SampleRecordsSection />

      <SectionCard title="Recent sample visits with you" subtitle="Newest first">
        {others.length > 0 ? (
          <VisitRows rows={others.slice(0, 5)} today={today} onOpen={onOpenVisit} sample />
        ) : (
          <Text variant="body-sm" tone="secondary" className="p-5">
            No earlier sample visits.
          </Text>
        )}
      </SectionCard>

      {earlier.length > 0 ? (
        <SectionCard title="Earlier sample prescriptions" subtitle="Newest first">
          <View className="gap-4 p-5">
            {earlier.slice(0, 6).map((v) => (
              <View key={v.id} className="gap-2">
                <Text variant="body-sm" className="font-inter-medium">
                  {formatVisit(v.date, v.startTime, today)}
                </Text>
                <MedicineList medicines={state.prescriptions![v.id]!.medicines} />
              </View>
            ))}
          </View>
        </SectionCard>
      ) : null}

      <PrescriptionEditor
        labels={{ title: "Prescription (Sample)", save: "Save sample prescription", saved: "Sample prescription saved" }}
        saved={saved?.medicines ?? null}
        savedAt={saved?.savedAt ?? null}
        canEdit={consultationPhase(visit, today) === "editable"}
        rows={draft?.rows ?? null}
        onRowsChange={(rows) => onDraftChange((prev) => (rows === null ? null : { rows, base: prev?.base ?? (saved ? [...saved.medicines] : null) }))}
        onSave={save}
        today={today}
      />
    </>
  );
}
