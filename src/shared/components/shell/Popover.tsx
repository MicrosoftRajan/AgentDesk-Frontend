import { useCallback, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Modal, Pressable, View, useWindowDimensions } from "react-native";
import Animated from "react-native-reanimated";

import { fadeIn } from "@/shared/components/ui/motion-presets";
import { Icon, Text } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

type Rect = { x: number; y: number; width: number; height: number };

/** Measures an anchor in window coordinates so a Popover can sit right under it. */
export function useAnchor() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const measure = useCallback((then: () => void) => {
    const node = ref.current;
    if (!node) return then();
    node.measureInWindow((x, y, width, height) => {
      setRect({ x, y, width, height });
      then();
    });
  }, []);
  return { ref, rect, measure };
}

const EDGE = 8;

/** Small floating menu under an anchor. Closes on outside tap, Escape (web), or Android back. */
export function Popover({
  visible,
  onClose,
  anchor,
  width = 248,
  label,
  placement = "below",
  children,
}: {
  visible: boolean;
  onClose: () => void;
  anchor: Rect | null;
  width?: number;
  /** Screen reader name for the menu. */
  label: string;
  /** Plan 52: "above" opens upwards, for anchors at the bottom of the screen (the tablet bar's More). */
  placement?: "below" | "above";
  children: ReactNode;
}) {
  const window = useWindowDimensions();
  const left = anchor
    ? Math.min(Math.max(anchor.x + anchor.width - width, EDGE), window.width - width - EDGE)
    : window.width - width - EDGE;
  const vertical =
    placement === "above" && anchor
      ? { bottom: window.height - anchor.y + 6, maxHeight: Math.max(anchor.y - 6 - EDGE, 0) }
      : { top: anchor ? anchor.y + anchor.height + 6 : 64 };

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={onClose} className="absolute inset-0" />
      <Animated.View
        entering={fadeIn}
        accessibilityRole="menu"
        aria-label={label}
        style={{ position: "absolute", left, width, ...vertical }}
        className="overflow-hidden rounded-lg border border-border bg-surface py-1.5 shadow-overlay native:corner-squircle"
      >
        {children}
      </Animated.View>
    </Modal>
  );
}

export function MenuItem({
  label,
  icon,
  onPress,
  selected,
  danger,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  selected?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      className="min-h-11 flex-row items-center gap-3 px-4 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary"
    >
      {icon ? <Icon name={icon} tone={danger ? "danger" : "secondary"} /> : null}
      <Text variant="body" tone={danger ? "danger" : "default"} className="flex-1">
        {label}
      </Text>
      {selected ? <Icon name="check" tone="accent" /> : null}
    </Pressable>
  );
}

export function MenuDivider() {
  return <View className="my-1.5 h-px bg-border" />;
}

export function MenuLabel({ children }: { children: string }) {
  return (
    <Text variant="caption" className={cn("px-4 pb-1 pt-2 uppercase")}>
      {children}
    </Text>
  );
}
