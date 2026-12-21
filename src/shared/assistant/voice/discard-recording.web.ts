/* Plan 80: on the web a recording is an in-memory Blob behind a blob: URL. Releasing the URL lets the
browser free it. Phones delete the cache file instead (discard-recording.ts). */
export function discardRecording(uri: string | null): void {
  if (!uri || !uri.startsWith("blob:")) return;
  try {
    URL.revokeObjectURL(uri);
  } catch {
    // Already released.
  }
}
