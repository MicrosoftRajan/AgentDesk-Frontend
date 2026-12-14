import { useEffect, useRef, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, type ScrollView, type ScrollViewProps } from "react-native";

/* Plan 68, phase 4. Phones only; the website uses KeyboardArea.web.tsx. Keeps the field being typed
in, and its buttons, above the on-screen keyboard. */

type ScrollViewInstance = React.ComponentRef<typeof ScrollView>;

/**
 * A workspace shell's content area. Android (edge-to-edge) needs the padding; on iOS each form's
 * scroll view insets itself (`keyboardScroll`). The bottom tabs stay where they are, behind the keyboard.
 */
export function KeyboardArea({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "android" ? "padding" : undefined}>
      {children}
    </KeyboardAvoidingView>
  );
}

/** The full-screen layer of a dialog or sheet: its content moves into the space above the keyboard. */
export function KeyboardOverlay({ children, className }: { children: ReactNode; className: string }) {
  return (
    <KeyboardAvoidingView className={className} behavior="padding">
      {children}
    </KeyboardAvoidingView>
  );
}

/** For a screen's main scroll view when it holds text fields. The first tap on a button works while typing. */
export const keyboardScroll: Pick<ScrollViewProps, "automaticallyAdjustKeyboardInsets" | "keyboardShouldPersistTaps"> = {
  automaticallyAdjustKeyboardInsets: true,
  keyboardShouldPersistTaps: "handled",
};

/** A tall dialog shrinks to the space left above the keyboard, so its title and buttons stay visible. */
export const dialogFit: { maxHeight: "100%" } | undefined = { maxHeight: "100%" };

/** For a sheet's scroll view: text fields come last in sheets, so scroll to the end when the keyboard opens. */
export function useSheetKeyboardScroll() {
  const ref = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const shown = Keyboard.addListener("keyboardDidShow", () => {
      clearTimeout(timer);
      // After the sheet has moved up.
      timer = setTimeout(() => ref.current?.scrollToEnd({ animated: true }), 100);
    });
    return () => {
      clearTimeout(timer);
      shown.remove();
    };
  }, []);
  return ref;
}
