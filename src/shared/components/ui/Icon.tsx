import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Image } from "expo-image";
import { View } from "react-native";

import { sizes as tokenSizes } from "@agentdesk/design-tokens";

import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { art, darkArt } from "@/shared/icons/art";
import { hasDarkArt, iconArt, type ArtChoice } from "@/shared/icons/art-model";
import { icons, type IconName } from "@/shared/icons/paths";
import { useTheme, type ColorToken } from "@/shared/theme";

import { aiLogoA11y } from "./ai-logo-shared";
import { AiLogo } from "./AiLogo";
import type { TextTone } from "./Text";

const sizes = tokenSizes.icon;

const toneTokens: Record<TextTone, ColorToken> = {
  default: "text",
  secondary: "text-secondary",
  tertiary: "text-tertiary",
  accent: "accent",
  onAccent: "on-accent",
  success: "success",
  warning: "warning",
  danger: "danger",
  info: "info",
  glass: "glass-text",
  glassMuted: "glass-muted",
  glassDanger: "glass-danger",
  onHero: "on-hero",
  light: "onboard-light-ink",
  lightMuted: "onboard-light-muted",
  lightTertiary: "onboard-light-tertiary",
  lightAccent: "onboard-light-accent",
  lightOnAccent: "onboard-light-on-accent",
  lightDanger: "onboard-light-danger",
};

export type IconProps = {
  name: IconName;
  size?: keyof typeof sizes;
  tone?: TextTone;
  /** Plan 67: an unselected tab. Full-colour art cannot change tone, so it fades; glyphs ignore this. */
  faded?: boolean;
  accessibilityLabel?: string;
};

/* Tones that sit on a filled accent or hero surface get the white AI logo. */
const onAccentTones: ReadonlySet<TextTone> = new Set(["onAccent", "onHero", "lightOnAccent", "glass", "glassMuted"]);

export function Icon(props: IconProps) {
  // Plan 47: the AI mark is the animated logo, not a font glyph.
  if (props.name === "ai") {
    const { size, tone = "default", accessibilityLabel } = props;
    return (
      <AiLogo size={size} variant={onAccentTones.has(tone) ? "onAccent" : "default"} accessibilityLabel={accessibilityLabel} />
    );
  }
  // Plan 67: full-colour art where there is some; status tones and filled accents keep the glyph.
  const choice = iconArt(props.name, props.tone ?? "default");
  if (choice) return <ArtIcon choice={choice} {...props} />;
  return <GlyphIcon {...props} />;
}

function ArtIcon({ choice, size = "md", faded = false, accessibilityLabel }: IconProps & { choice: ArtChoice }) {
  const { resolved } = useTheme();
  const { key, ground } = choice;
  const onDark = (ground === "theme" ? resolved : ground) === "dark";
  const px = sizes[size];

  return (
    <View {...aiLogoA11y(accessibilityLabel)} style={{ width: px, height: px, opacity: faded ? 0.6 : 1 }}>
      <Image
        source={onDark && hasDarkArt(key) ? darkArt[key] : art[key]}
        contentFit="contain"
        style={{ width: px, height: px }}
      />
    </View>
  );
}

function GlyphIcon({ name, size = "md", tone = "default", accessibilityLabel }: IconProps) {
  const color = useThemeColor(toneTokens[tone]);
  const px = sizes[size];

  const a11y = accessibilityLabel
    ? ({ accessible: true, accessibilityRole: "image" as const, accessibilityLabel })
    : ({
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants" as const,
        "aria-hidden": true,
      });

  return <MaterialCommunityIcons {...a11y} name={icons[name]} size={px} color={color} />;
}
