import { Pressable } from "react-native";

import { DropZoneFace } from "./DropZoneFace";

/** Shared by DropZone.tsx (phones) and DropZone.web.tsx (drag and drop). */
export type DropZoneProps = {
  onPick: () => void;
  /** Web only: a file dropped on the zone. Phones have no drag and drop. */
  onDropFile: (file: File) => void;
  disabled: boolean;
  shakeKey: number;
  error: string | null;
};

/* Plan 50, phones: the zone is one large tap target that opens the system picker. */
export function DropZone({ onPick, disabled, shakeKey, error }: DropZoneProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Choose a file to upload"
      accessibilityHint="PDF, JPG or PNG, up to 10 MB"
      disabled={disabled}
      onPress={onPick}
    >
      <DropZoneFace active={false} shakeKey={shakeKey} error={error} web={false} />
    </Pressable>
  );
}
