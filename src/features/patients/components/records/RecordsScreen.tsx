import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Platform, ScrollView, View } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Badge, Button, EmptyState, Modal, Text, useToast } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { RecordListSkeleton } from "../skeletons/PatientSkeletons";

import { SectionError } from "../dashboard/SectionError";
import { deleteRecord, getRecordLink, type MedicalRecord } from "../../api/records";
import { useMyRecords } from "../../hooks/useMedicalRecords";
import { clinicNow, formatDay } from "../../lib/clinic-time";
import { formatBytes, formatRecordDate, RECORD_TYPE_LABEL } from "../../lib/records";
import { UploadRecordDialog } from "./UploadRecordDialog";

/* The patient's medical records (plan 49c): real data from the server, own records only, newest
first. Upload a PDF or photo (the animated dialog, plan 50), open it through a short-lived link,
delete what you uploaded.
Nothing is stored on the device. Same frame as the Notifications and Prescriptions screens. */

export function RecordsScreen() {
  const pull = usePullToRefresh();
  const list = useMyRecords();
  const toast = useToast();
  const today = clinicNow(new Date()).date;
  const [uploading, setUploading] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<MedicalRecord | null>(null);
  const [removing, setRemoving] = useState(false);

  const open = async (record: MedicalRecord) => {
    setOpening(record.id);
    try {
      const { url } = await getRecordLink(record.id);
      // The link works for a few minutes and is never stored by the app.
      if (Platform.OS === "web") window.open(url, "_blank", "noopener,noreferrer");
      else await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      toast({ message: e instanceof ApiError ? e.message : "Couldn't open the file. Try again.", tone: "danger" });
    } finally {
      setOpening(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setRemoving(true);
    try {
      await deleteRecord(deleting.id);
      toast({ message: "Record deleted", tone: "success" });
      setDeleting(null);
      list.refresh();
    } catch (e) {
      toast({ message: e instanceof ApiError ? e.message : "Couldn't delete the record. Try again.", tone: "danger" });
    } finally {
      setRemoving(false);
    }
  };

  return (
    <ScrollView className="flex-1" refreshControl={pull} contentContainerClassName="mx-auto w-full max-w-[760px] gap-6 px-5 py-8">
      <View className="flex-row items-center justify-between gap-4">
        <Text variant="h3" accessibilityRole="header">
          Medical Records
        </Text>
        <Button title="Upload record" variant="secondary" size="sm" onPress={() => setUploading(true)} />
      </View>
      <Text variant="body-sm" tone="secondary">
        PDF, JPG or PNG, up to 10 MB. Only you and doctors caring for you can open them.
      </Text>

      {list.status === "loading" ? (
        <RecordListSkeleton />
      ) : list.status === "error" ? (
        <SectionError error={list.error} onRetry={list.reload} />
      ) : list.data.records.length === 0 ? (
        <View className="rounded-xl border border-border native:corner-squircle">
          <EmptyState
            icon="records"
            title="No records yet"
            description="Upload reports, scans or prescriptions from other clinics so your doctor can see them."
            action={<Button title="Upload record" size="md" onPress={() => setUploading(true)} />}
          />
        </View>
      ) : (
        <View className="gap-3">
          {list.data.records.map((r) => (
            <View key={r.id} className="gap-3 rounded-xl border border-border bg-surface p-5 native:corner-squircle">
              <View className="flex-row items-start justify-between gap-3">
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text variant="label" numberOfLines={2}>
                    {r.title}
                  </Text>
                  <Text variant="caption">
                    {[RECORD_TYPE_LABEL[r.recordType], r.recordDate ? formatRecordDate(r.recordDate) : null, formatBytes(r.sizeBytes)]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
                <Badge label={r.mimeType === "application/pdf" ? "PDF" : "Image"} tone="neutral" />
              </View>
              <Text variant="caption">{`Uploaded ${formatDay(clinicNow(new Date(r.uploadedAt)).date, today)}`}</Text>
              <View className="flex-row flex-wrap gap-3">
                <Button
                  title={opening === r.id ? "Opening…" : "Open"}
                  variant="outline"
                  size="sm"
                  disabled={opening !== null}
                  onPress={() => void open(r)}
                />
                {r.canDelete ? <Button title="Delete" variant="text-danger" size="sm" onPress={() => setDeleting(r)} /> : null}
              </View>
            </View>
          ))}
          {list.data.pagination.total > list.data.records.length ? (
            <Text variant="caption" className="text-center">
              Showing the latest {list.data.records.length} of {list.data.pagination.total}.
            </Text>
          ) : null}
        </View>
      )}

      <UploadRecordDialog
        visible={uploading}
        today={today}
        onClose={() => setUploading(false)}
        onUploaded={() => {
          setUploading(false);
          toast({ message: "Record uploaded", tone: "success" });
          list.refresh();
        }}
      />

      <Modal
        visible={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete this record?"
        description="The file is removed for you and your doctors. This can't be undone."
        dismissible={!removing}
        actions={
          <>
            <Button title="Keep it" variant="text" size="md" disabled={removing} onPress={() => setDeleting(null)} />
            <Button title="Delete" variant="destructive" size="md" loading={removing} disabled={removing} onPress={() => void confirmDelete()} />
          </>
        }
      />
    </ScrollView>
  );
}
