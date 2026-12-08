import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Platform, View } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Badge, Button, Divider, Text, useToast } from "@/shared/components/ui";

import { formatDay, clinicNow } from "../../../../patients/lib/clinic-time";
import { formatBytes, formatRecordDate, RECORD_TYPE_LABEL } from "../../../../patients/lib/records";
import { getPatientRecordLink } from "../../../api/medical-records";
import { usePatientRecords } from "../../../hooks/usePatientRecords";
import { SectionBody, SectionCard } from "../../SectionCard";

/* Plan 49d: the files a patient uploaded, read-only, for a doctor who cares for them. Shown on the
doctor's patient page and on the visit once the consultation has started. Open uses the same
5-minute link as the patient's own screen; doctors can't upload, rename or delete. The server
decides who may see the list (404 for a doctor with no visit with this patient). */
export function PatientRecordsSection({ patientId, today }: { patientId: string; today: string }) {
  const records = usePatientRecords(patientId);
  const toast = useToast();
  const [opening, setOpening] = useState<string | null>(null);

  const open = async (id: string) => {
    setOpening(id);
    try {
      const { url } = await getPatientRecordLink(id);
      // The link works for a few minutes and is never stored by the app.
      if (Platform.OS === "web") window.open(url, "_blank", "noopener,noreferrer");
      else await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      toast({ message: e instanceof ApiError ? e.message : "Couldn't open the file. Try again.", tone: "danger" });
    } finally {
      setOpening(null);
    }
  };

  return (
    <SectionCard
      title="Medical records"
      subtitle="Uploaded by the patient · newest first"
      refreshing={records.refreshing}
      action={
        records.status === "ready" ? (
          <Button title="Refresh" variant="text" size="sm" disabled={records.refreshing} onPress={records.refresh} />
        ) : null
      }
    >
      <SectionBody
        section={records}
        isEmpty={(d) => d.records.length === 0}
        empty={{ icon: "records", title: "No records uploaded", description: "Reports and scans the patient uploads appear here." }}
      >
        {(d) => (
          <View>
            {d.records.map((r, i) => (
              <View key={r.id}>
                {i > 0 ? <Divider /> : null}
                <View className="flex-row items-center gap-3 px-5 py-4">
                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text variant="body-sm" className="font-inter-medium" numberOfLines={2}>
                      {r.title}
                    </Text>
                    <Text variant="caption" numberOfLines={2}>
                      {[
                        RECORD_TYPE_LABEL[r.recordType],
                        r.recordDate ? formatRecordDate(r.recordDate) : null,
                        formatBytes(r.sizeBytes),
                        `Uploaded ${formatDay(clinicNow(new Date(r.uploadedAt)).date, today)}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </View>
                  <Badge label={r.mimeType === "application/pdf" ? "PDF" : "Image"} tone="neutral" />
                  <Button
                    title={opening === r.id ? "Opening…" : "Open"}
                    variant="outline"
                    size="sm"
                    disabled={opening !== null}
                    onPress={() => void open(r.id)}
                  />
                </View>
              </View>
            ))}
            {d.pagination.total > d.records.length ? (
              <Text variant="caption" className="px-5 pb-4 text-center">
                Showing the latest {d.records.length} of {d.pagination.total}.
              </Text>
            ) : null}
          </View>
        )}
      </SectionBody>
    </SectionCard>
  );
}

/* Development demo mode only: sample patients have no uploaded files, so the section says so. */
export function SampleRecordsSection() {
  return (
    <SectionCard title="Medical records (Sample)" subtitle="Uploaded by the patient">
      <Text variant="body-sm" tone="secondary" className="p-5">
        Sample patients have no uploaded files. On a real patient, the reports and scans they upload appear here and you can open them.
      </Text>
    </SectionCard>
  );
}
