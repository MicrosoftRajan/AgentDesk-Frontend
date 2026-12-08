import { router } from "expo-router";
import { View } from "react-native";

import { Avatar, Button, Text } from "@/shared/components/ui";

import { formatTime, formatVisit } from "../../lib/clinic-time";
import { medicineLines, NO_MEDICINES, savedLabel, type PatientMedicine, type PatientPrescription } from "../../lib/prescriptions";

/* Plan 48d: one saved prescription for the patient. Same card language as the visit page (outline
card, canvas-subtle rows, existing Text variants). Read only. */

export function MedicineRows({ medicines }: { medicines: readonly PatientMedicine[] }) {
  if (medicines.length === 0) {
    return (
      <Text variant="body-sm" tone="secondary">
        {NO_MEDICINES}
      </Text>
    );
  }
  return (
    <View accessibilityRole="list" className="gap-2">
      {medicines.map((m, i) => {
        const line = medicineLines(m);
        return (
          <View key={i} className="gap-0.5 rounded-lg bg-canvas-subtle p-3 native:corner-squircle">
            <Text variant="body-sm" className="font-inter-medium">
              {line.title}
            </Text>
            {line.detail ? <Text variant="caption">{line.detail}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

export function PrescriptionCard({ prescription: p, today }: { prescription: PatientPrescription; today: string }) {
  return (
    <View className="gap-4 rounded-xl border border-border bg-surface p-5 native:corner-squircle">
      <View className="flex-row items-center gap-4">
        <Avatar name={p.doctor.fullName} size="md" />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="label" numberOfLines={2}>
            {p.doctor.fullName}
          </Text>
          <Text variant="body-sm" tone="secondary">
            {p.doctor.specialization}
          </Text>
        </View>
      </View>
      <View className="gap-0.5">
        <Text variant="body-sm" className="font-inter-medium">
          {`Visit ${formatVisit(p.visit.date, p.visit.startTime, today)} – ${formatTime(p.visit.endTime)}`}
        </Text>
        <Text variant="caption">{savedLabel(p.savedAt, today)}</Text>
      </View>
      <MedicineRows medicines={p.medicines} />
      <Button
        title="Open visit"
        variant="text"
        size="sm"
        className="self-start"
        onPress={() => router.push({ pathname: "/patient/appointments/[id]", params: { id: p.appointmentId } })}
      />
    </View>
  );
}
