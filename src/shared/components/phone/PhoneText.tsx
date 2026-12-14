import { Text, type TextProps } from "@/shared/components/ui";

/**
 * Plan 69: the shared Text without Android's extra font padding, which otherwise sits Inter a few
 * pixels low beside icons. Same variants and tones as Text.
 */
export function PhoneText({ style, ...props }: TextProps) {
  return <Text {...props} style={[{ includeFontPadding: false }, style]} />;
}
