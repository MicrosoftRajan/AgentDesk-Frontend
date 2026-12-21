import { File } from "expo-file-system";

/* Plan 80: deletes a finished or cancelled recording from the app's cache folder (phones). The web
twin (discard-recording.web.ts) releases the browser's blob: URL instead. Never throws: a file that
is already gone is fine. */
export function discardRecording(uri: string | null): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Already removed, or not ours to remove. Nothing to report: the path is never logged.
  }
}
