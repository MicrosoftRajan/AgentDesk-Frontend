import { useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";

import { sizes as tokenSizes } from "@agentdesk/design-tokens";

import { cn } from "@/shared/lib/cn";

import { defaultAvatarIndex } from "./avatar-pick";
import { DEFAULT_AVATAR_COUNT, DefaultAvatar } from "./DefaultAvatars";
import { Text, type TextVariant } from "./Text";

export const sizes = tokenSizes.avatar;

export type AvatarSize = keyof typeof sizes;

const initialsVariant: Record<AvatarSize, TextVariant> = { sm: "label", md: "h4", lg: "h3" };

export type AvatarProps = {
  name: string;
  /* The user's photo (avatar_url). Shown first when set and it loads. */
  src?: string;
  /* A stable ID (the user ID). Without a photo, picks one of the built-in pictures for this
  person, always the same one. Without a seed, initials are shown instead. */
  seed?: string;
  size?: AvatarSize;
  className?: string;
};

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}` : (parts[0]?.slice(0, 2) ?? "");
  return letters.toUpperCase();
}

/** Photo → the person's built-in picture → initials on the accent tint. Always a circle. */
export function Avatar({ name, src, seed, size = "md", className }: AvatarProps) {
  const pixel = sizes[size];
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
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      style={{ width: pixel, height: pixel }}
      className={cn("items-center justify-center overflow-hidden rounded-full", !showImage && !seed && "bg-accent-soft", className)}
    >
      {showImage ? (
        <Image
          source={{ uri: src }}
          contentFit="cover"
          onError={() => setFailed(true)}
          style={{ width: pixel, height: pixel }}
        />
      ) : seed ? (
        <DefaultAvatar index={defaultAvatarIndex(seed, DEFAULT_AVATAR_COUNT)} size={pixel} />
      ) : (
        <Text variant={initialsVariant[size]} tone="accent">
          {initials(name)}
        </Text>
      )}
    </View>
  );
}
