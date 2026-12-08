import { ScrollView, View, type ViewProps } from "react-native";

import { cn } from "@/shared/lib/cn";

export type ScreenProps = ViewProps & {
  scroll?: boolean;
  /** Pad for the status bar. Turn off for screens under a stack header. */
  safeTop?: boolean;
  safeBottom?: boolean;
  className?: string;
  contentClassName?: string;
};

export function Screen({
  scroll = false,
  safeTop = true,
  safeBottom = true,
  className,
  contentClassName,
  children,
  ...props
}: ScreenProps) {
  const content = cn("gap-3 px-5 py-4", contentClassName);

  return (
    <View
      className={cn("flex-1 bg-canvas", safeTop && "pt-safe", safeBottom && "pb-safe", className)}
      {...props}
    >
      {scroll ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName={content}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View className={cn("flex-1", content)}>{children}</View>
      )}
    </View>
  );
}
