import { Image } from "expo-image";
import { useState } from "react";
import { View } from "react-native";

import { DEFAULT_AVATAR_COUNT, DefaultAvatar } from "@/shared/components/ui";
import { defaultAvatarIndex } from "@/shared/components/ui/avatar-pick";
import { cn } from "@/shared/lib/cn";

export type DoctorPhotoProps = {
  name: string;
  /** profiles.avatar_url, when the doctor has one. */
  src?: string | null;
  /** Usually the doctor id: picks the same drawn avatar every time when there is no photo. */
  seed: string;
  size: number;
  className?: string;
};

/**
 * Plan 69: a large round portrait (the shared Avatar stops at 80 px and is frozen). The doctor's real
 * photo when there is one, otherwise their drawn default avatar. Never a stock photo.
 */
export function DoctorPhoto({ name, src, seed, size, className }: DoctorPhotoProps) {
  const [failed, setFailed] = useState(false);
  // Plan 77: reset while rendering when the input changes (React’s documented pattern), not in an effect after paint.
  const [prevSrc, setPrevSrc] = useState(src);
  if (src !== prevSrc) {
    setPrevSrc(src);
    setFailed(false);
  }
  const showImage = Boolean(src) && !failed;

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Photo of ${name}`}
      className={cn("items-center justify-center overflow-hidden rounded-full bg-accent-soft", className)}
      style={{ width: size, height: size }}
    >
      {showImage ? (
        <Image
          source={{ uri: src! }}
          style={{ width: size, height: size }}
          contentFit="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <DefaultAvatar index={defaultAvatarIndex(seed, DEFAULT_AVATAR_COUNT)} size={size} />
      )}
    </View>
  );
}
