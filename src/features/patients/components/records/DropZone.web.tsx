import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable } from "react-native";

import type { DropZoneProps } from "./DropZone";
import { DropZoneFace } from "./DropZoneFace";

/* Plan 50, web: click to pick, or drag a file onto the zone. Uses the browser's own drag events
on the zone's element, so no library is added. Only the first dropped file is taken; it goes
through the same checks as a picked one. */
export function DropZone({ onPick, onDropFile, disabled, shakeKey, error }: DropZoneProps) {
  const ref = useRef<ComponentRef<typeof Pressable>>(null);
  const [active, setActive] = useState(false);
  const latest = useRef({ onDropFile, disabled });
  // Plan 77: kept current after every commit (not during render), before any drop event can read it.
  useLayoutEffect(() => {
    latest.current = { onDropFile, disabled };
  });

  useEffect(() => {
    const el = ref.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    // Entering a child fires dragleave on the parent; count to know when the file really left.
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e) || latest.current.disabled) return;
      e.preventDefault();
      depth += 1;
      setActive(true);
    };
    const over = (e: DragEvent) => {
      if (!hasFiles(e) || latest.current.disabled) return;
      e.preventDefault(); // allows the drop
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setActive(false);
    };
    const drop = (e: DragEvent) => {
      e.preventDefault(); // never let the browser open the file itself
      depth = 0;
      setActive(false);
      const file = e.dataTransfer?.files?.[0];
      if (file && !latest.current.disabled) latest.current.onDropFile(file);
    };
    el.addEventListener("dragenter", enter);
    el.addEventListener("dragover", over);
    el.addEventListener("dragleave", leave);
    el.addEventListener("drop", drop);
    return () => {
      el.removeEventListener("dragenter", enter);
      el.removeEventListener("dragover", over);
      el.removeEventListener("dragleave", leave);
      el.removeEventListener("drop", drop);
    };
  }, []);

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel="Choose a file to upload, or drop one here"
      accessibilityHint="PDF, JPG or PNG, up to 10 MB"
      disabled={disabled}
      onPress={onPick}
    >
      <DropZoneFace active={active} shakeKey={shakeKey} error={error} web />
    </Pressable>
  );
}
