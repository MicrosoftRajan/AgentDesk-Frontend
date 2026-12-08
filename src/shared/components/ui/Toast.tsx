import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";

import type { IconName } from "@/shared/icons/paths";

import { Icon } from "./Icon";
import { fadeIn, fadeOut } from "./motion-presets";
import { Text, type TextTone } from "./Text";

const tones = {
  neutral: { icon: null, iconTone: "secondary" },
  success: { icon: "check-circle", iconTone: "success" },
  warning: { icon: "alert", iconTone: "warning" },
  danger: { icon: "alert", iconTone: "danger" },
} as const satisfies Record<string, { icon: IconName | null; iconTone: TextTone }>;

export type ToastTone = keyof typeof tones;
export type ToastInput = { message: string; tone?: ToastTone; durationMs?: number };

type ToastState = ToastInput & { id: number };

const DEFAULT_DURATION_MS = 3000;

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

/** `const toast = useToast(); toast({ message: "Saved", tone: "success" })`. One toast at a time. */
export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside <ToastProvider>");
  return show;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const nextId = useRef(0);

  const show = useCallback((input: ToastInput) => {
    nextId.current += 1;
    setToast({ ...input, id: nextId.current });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.durationMs ?? DEFAULT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      <View className="flex-1">
        {children}
        <View pointerEvents="box-none" className="absolute inset-x-0 bottom-0 items-center px-5 pb-safe-offset-4">
          {toast ? <ToastView key={toast.id} toast={toast} /> : null}
        </View>
      </View>
    </ToastContext.Provider>
  );
}

function ToastView({ toast }: { toast: ToastState }) {
  const t = tones[toast.tone ?? "neutral"];
  return (
    <Animated.View
      entering={fadeIn}
      exiting={fadeOut}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className="max-w-[480px] flex-row items-center gap-2.5 rounded-full border border-border bg-surface px-5 py-3 shadow-raised"
    >
      {t.icon ? <Icon name={t.icon} tone={t.iconTone} /> : null}
      <Text variant="body-sm" className="shrink font-inter-medium">
        {toast.message}
      </Text>
    </Animated.View>
  );
}
