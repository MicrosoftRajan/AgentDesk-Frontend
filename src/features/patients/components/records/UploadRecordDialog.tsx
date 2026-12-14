import * as DocumentPicker from "expo-document-picker";
import { useEffect, useRef, useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { ApiError } from "@/shared/api/client";
import { Button, Icon, IconButton, Input, Modal, Select, Text } from "@/shared/components/ui";
import { markIn, rowIn, rowOut } from "@/shared/components/ui/motion-presets";

import { uploadRecord, type MedicalRecord } from "../../api/records";
import {
  cleanFileName,
  formatBytes,
  pickedFileProblem,
  pickedMime,
  RECORD_MIME_TYPES,
  RECORD_TITLE_MAX,
  RECORD_TYPE_OPTIONS,
  titleFromFileName,
  validateRecordForm,
  type RecordFormErrors,
  type RecordMime,
  type RecordType,
} from "../../lib/records";
import { DateOfBirthField } from "../profile/DateOfBirthField";
import { DropZone } from "./DropZone";

/** A file the patient chose: kept in memory only until it is sent, then dropped. */
type ChosenFile = { name: string; size: number; mimeType: RecordMime; body: Blob };

/** How long the success tick shows before the dialog closes. */
const DONE_MS = 700;

/* Plan 50: one animated dialog for adding a record (replaces the 49c picker-then-sheet flow).
Choose a file (tap, click, or drop it on the web), fill in the details, upload. The checks are
the same as before and the server checks the bytes again. Nothing is stored on the device:
closing the dialog drops the file. Built from the existing Modal, fields and buttons. */
export function UploadRecordDialog({
  visible,
  today,
  onClose,
  onUploaded,
}: {
  visible: boolean;
  today: string;
  onClose: () => void;
  onUploaded: (record: MedicalRecord) => void;
}) {
  const { height } = useWindowDimensions();
  const [file, setFile] = useState<ChosenFile | null>(null);
  const [zoneError, setZoneError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [picking, setPicking] = useState(false);
  const [title, setTitle] = useState("");
  const [recordType, setRecordType] = useState<RecordType | null>(null);
  const [date, setDate] = useState({ day: "", month: "", year: "" });
  const [errors, setErrors] = useState<RecordFormErrors>({});
  const [phase, setPhase] = useState<"edit" | "uploading" | "done">("edit");
  const [failure, setFailure] = useState<string | null>(null);
  const doneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Each opening starts empty; closing drops the file from memory. Plan 77: reset while rendering when the input changes (React’s documented pattern), not in an effect after paint.
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    setFile(null);
    setZoneError(null);
    setShakeKey(0);
    setTitle("");
    setRecordType(null);
    setDate({ day: "", month: "", year: "" });
    setErrors({});
    setPhase("edit");
    setFailure(null);
  }

  useEffect(() => () => {
    if (doneTimer.current) clearTimeout(doneTimer.current);
  }, []);

  const busy = phase !== "edit";

  const refuse = (message: string) => {
    setZoneError(message);
    setShakeKey((k) => k + 1);
  };

  const accept = (name: string, size: number, mimeType: RecordMime, body: Blob) => {
    setZoneError(null);
    setFailure(null);
    setFile({ name, size, mimeType, body });
    setTitle((t) => t || titleFromFileName(name));
  };

  const pick = async () => {
    setPicking(true);
    try {
      // No cache copy on phones and no base64 copy on the web: the file is read once, sent, dropped.
      const result = await DocumentPicker.getDocumentAsync({
        type: [...RECORD_MIME_TYPES],
        multiple: false,
        copyToCacheDirectory: false,
        base64: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const problem = pickedFileProblem(asset);
      const mimeType = pickedMime(asset);
      if (problem || !mimeType) return refuse(problem ?? "Choose a PDF, JPG or PNG file.");
      const body: Blob = asset.file ?? (await (await fetch(asset.uri)).blob());
      const size = asset.size ?? body.size;
      const sizeProblem = pickedFileProblem({ name: asset.name, size, mimeType });
      if (sizeProblem) return refuse(sizeProblem);
      accept(asset.name, size, mimeType, body);
    } catch {
      refuse("Couldn't read that file. Try another one.");
    } finally {
      setPicking(false);
    }
  };

  // Web only: a file dropped on the zone gets the same checks as a picked one.
  const drop = (dropped: File) => {
    const asset = { name: dropped.name, size: dropped.size, mimeType: dropped.type || null };
    const problem = pickedFileProblem(asset);
    const mimeType = pickedMime(asset);
    if (problem || !mimeType) return refuse(problem ?? "Choose a PDF, JPG or PNG file.");
    accept(dropped.name, dropped.size, mimeType, dropped);
  };

  const submit = async () => {
    if (!file) return;
    const checked = validateRecordForm({ title, recordType, ...date }, today);
    setErrors(checked.errors);
    if (Object.keys(checked.errors).length > 0 || !recordType) return;
    setPhase("uploading");
    setFailure(null);
    try {
      const record = await uploadRecord(
        {
          title: title.trim(),
          recordType,
          recordDate: checked.recordDate,
          fileName: cleanFileName(file.name),
          mimeType: file.mimeType,
          sizeBytes: file.size,
        },
        file.body,
      );
      setPhase("done");
      doneTimer.current = setTimeout(() => onUploaded(record), DONE_MS);
    } catch (e) {
      setPhase("edit");
      setFailure(e instanceof ApiError ? e.message : "Couldn't upload the file. Try again.");
    }
  };

  return (
    <Modal
      visible={visible}
      onClose={busy ? () => {} : onClose}
      dismissible={!busy}
      title="Upload a record"
      description="Supported formats: PDF, JPG, PNG · up to 10 MB"
      actions={
        phase === "done" ? null : (
          <>
            <Button title="Cancel" variant="text" size="md" disabled={busy} onPress={onClose} />
            <Button
              title={phase === "uploading" ? "Uploading…" : "Upload"}
              size="md"
              loading={phase === "uploading"}
              disabled={busy || !file}
              onPress={() => void submit()}
            />
          </>
        )
      }
    >
      {phase === "done" ? (
        <Animated.View entering={markIn} className="items-center gap-3 py-6" accessibilityLiveRegion="polite">
          <View className="size-16 items-center justify-center rounded-full bg-success-soft">
            <Icon name="check" size="lg" tone="success" />
          </View>
          <Text variant="label">Record uploaded</Text>
        </Animated.View>
      ) : (
        <ScrollView style={{ maxHeight: height * 0.62 }} contentContainerClassName="gap-5" keyboardShouldPersistTaps="handled">
          {file ? (
            <Animated.View entering={rowIn} exiting={rowOut} className="gap-0 overflow-hidden rounded-lg bg-canvas-subtle native:corner-squircle">
              <View className="flex-row items-center gap-3 p-4">
                <View className="size-10 items-center justify-center rounded-md bg-accent-soft">
                  <Icon name={file.mimeType === "application/pdf" ? "file-pdf" : "file-image"} tone="accent" />
                </View>
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text variant="body-sm" className="font-inter-medium" numberOfLines={1}>
                    {cleanFileName(file.name)}
                  </Text>
                  <Text variant="caption">{phase === "uploading" ? `Uploading · ${formatBytes(file.size)}` : formatBytes(file.size)}</Text>
                </View>
                <IconButton
                  accessibilityLabel="Remove this file"
                  icon={<Icon name="trash" tone="secondary" />}
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onPress={() => {
                    setFile(null);
                    setTitle("");
                  }}
                />
              </View>
              {phase === "uploading" ? <UploadBar /> : null}
            </Animated.View>
          ) : (
            <DropZone onPick={() => void pick()} onDropFile={drop} disabled={picking} shakeKey={shakeKey} error={zoneError} />
          )}

          {file ? (
            <Animated.View entering={rowIn} className="gap-5">
              <Input
                label="Title"
                value={title}
                onChangeText={setTitle}
                maxLength={RECORD_TITLE_MAX}
                error={errors.title}
                disabled={busy}
                placeholder="e.g. Blood test, March"
              />
              <Select label="Type" value={recordType} options={RECORD_TYPE_OPTIONS} onChange={setRecordType} error={errors.recordType} disabled={busy} />
              <DateOfBirthField
                label="Date on the record (optional)"
                day={date.day}
                month={date.month}
                year={date.year}
                onChange={(part, value) => setDate((d) => ({ ...d, [part]: value }))}
                error={errors.recordDate}
                disabled={busy}
              />
            </Animated.View>
          ) : null}

          <Text variant="caption">Only you and doctors caring for you can open this file. It isn&apos;t saved on this device.</Text>
          {failure ? (
            <Text accessibilityRole="alert" variant="body-sm" tone="danger">
              {failure}
            </Text>
          ) : null}
        </ScrollView>
      )}
    </Modal>
  );
}

/* An indeterminate bar under the file row while it uploads. `fetch` gives no byte progress, so it
never shows a made-up percentage. With Reduce Motion on it is a still, full-width bar. */
function UploadBar() {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);

  useEffect(() => {
    if (reduce || width === 0) return;
    x.value = 0;
    x.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }), -1);
  }, [reduce, width, x]);

  const style = useAnimatedStyle(() => ({
    width: reduce ? width : width * 0.35,
    transform: [{ translateX: reduce ? 0 : -width * 0.35 + x.value * width * 1.35 }],
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Uploading"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className="h-1 w-full overflow-hidden bg-accent-soft"
    >
      <Animated.View style={style} className="h-full rounded-full bg-accent" />
    </View>
  );
}
