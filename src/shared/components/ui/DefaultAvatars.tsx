/* The 8 built-in avatar pictures (plan 24), drawn with react-native-svg so they stay sharp at any
size and ship inside the app. Each is a simple head-and-shoulders figure; they differ by background,
skin tone, hair style and colour, and clothing. They show a person, never a real one. */
import { useId } from "react";
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from "react-native-svg";

type Hair = "short" | "long" | "bun" | "curly";

type Look = { bg: string; skin: string; hair: string; hairStyle: Hair; shirt: string };

/* Illustration colours, chosen to read well in light and dark themes. */
const LOOKS: readonly Look[] = [
  { bg: "#DCEBFF", skin: "#F1C7A5", hair: "#3B2A20", hairStyle: "short", shirt: "#2F6FDB" },
  { bg: "#FDE2E4", skin: "#C98E6B", hair: "#1E1A18", hairStyle: "long", shirt: "#D9466F" },
  { bg: "#DDF4E4", skin: "#8D5B3E", hair: "#121212", hairStyle: "curly", shirt: "#1E9E6A" },
  { bg: "#FFF1D6", skin: "#F4D3B5", hair: "#B5651D", hairStyle: "bun", shirt: "#E08A1E" },
  { bg: "#EDE4FF", skin: "#E0AC86", hair: "#4A3326", hairStyle: "long", shirt: "#7A4FD8" },
  { bg: "#D9F3F6", skin: "#6E4630", hair: "#0F0F0F", hairStyle: "short", shirt: "#138C9B" },
  { bg: "#FFE5D6", skin: "#D9A07A", hair: "#2B211C", hairStyle: "bun", shirt: "#E2603C" },
  { bg: "#E6EAF0", skin: "#F0BE98", hair: "#7A5230", hairStyle: "curly", shirt: "#4A5A75" },
];

export const DEFAULT_AVATAR_COUNT = LOOKS.length;

function HairBack({ look }: { look: Look }) {
  if (look.hairStyle === "long") return <Path d="M31 44 C31 24 40 18 50 18 C60 18 69 24 69 44 L71 70 L29 70 Z" fill={look.hair} />;
  if (look.hairStyle === "bun") return <Circle cx={50} cy={19} r={8} fill={look.hair} />;
  return null;
}

function HairFront({ look }: { look: Look }) {
  switch (look.hairStyle) {
    case "curly":
      return (
        <G fill={look.hair}>
          {[
            [35, 34],
            [39, 27],
            [45, 23],
            [52, 22],
            [59, 25],
            [64, 30],
            [66, 37],
          ].map(([cx, cy]) => (
            <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={6.5} />
          ))}
        </G>
      );
    case "long":
      return <Path d="M33 41 C34 29 41 23 50 23 C59 23 66 29 67 41 C61 33 52 31 44 33 C39 35 35 38 33 41 Z" fill={look.hair} />;
    default:
      return <Path d="M33 40 C33 27 41 21 50 21 C59 21 67 27 67 40 C63 33 57 30 50 30 C43 30 37 33 33 40 Z" fill={look.hair} />;
  }
}

export function DefaultAvatar({ index, size }: { index: number; size: number }) {
  const look = LOOKS[((index % LOOKS.length) + LOOKS.length) % LOOKS.length]!;
  // useId can contain ":" which breaks url(#…) on web, so keep letters and digits only.
  const clipId = `avatar-clip-${useId().replace(/[^A-Za-z0-9]/g, "")}`;

  return (
    // No accessibility props here: react-native-svg passes them to the DOM on web, where they are
    // invalid. Avatar's wrapping View is the labelled, accessible image.
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={clipId}>
          <Circle cx={50} cy={50} r={50} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${clipId})`}>
        <Rect x={0} y={0} width={100} height={100} fill={look.bg} />
        <HairBack look={look} />
        <Rect x={44} y={54} width={12} height={12} rx={4} fill={look.skin} />
        <Path d="M16 104 C16 80 31 68 50 68 C69 68 84 80 84 104 Z" fill={look.shirt} />
        <Path d="M43 68 L50 76 L57 68 Z" fill={look.skin} />
        <Circle cx={50} cy={42} r={17} fill={look.skin} />
        <HairFront look={look} />
        <Circle cx={44} cy={44} r={1.9} fill="#1F1A17" />
        <Circle cx={56} cy={44} r={1.9} fill="#1F1A17" />
        <Path d="M45 50 Q50 54 55 50" stroke="#1F1A17" strokeWidth={1.8} strokeLinecap="round" fill="none" />
      </G>
    </Svg>
  );
}
