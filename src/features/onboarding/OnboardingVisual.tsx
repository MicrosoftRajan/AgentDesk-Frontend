import { Image } from "expo-image";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { colorValue } from "@agentdesk/design-tokens";

import { BrandMark, Text } from "@/shared/components/ui";

import type { SlideVisual } from "./lib/flow";

/* The illustrations live in frontend/public/Splash (one copy each, bundled from there). */
const CARE = require("../../../public/Splash/doctor-checking-patient.png");
const CONNECT = require("../../../public/Splash/doctor-calls-up-intern-for-meeting.png");

const WHITE = colorValue("brand-on-ink", "light");

/** Picture area for one onboarding page. Decorative: the headline carries the meaning. */
export function OnboardingVisual({ visual, wide }: { visual: SlideVisual; wide: boolean }) {
  if (visual === "rings") return <Rings />;
  if (visual === "care") {
    return (
      <Image
        source={CARE}
        contentFit="contain"
        contentPosition={wide ? "center" : "bottom"}
        accessible={false}
        style={{ flex: 1, width: "100%" }}
      />
    );
  }
  return <ConnectCard wide={wide} />;
}

/** The AgentDesk mark in soft white rings. */
function Rings() {
  return (
    <View aria-hidden className="flex-1 items-center justify-center">
      <View className="aspect-square w-full max-w-[420px] items-center justify-center">
        <Svg viewBox="0 0 200 200" width="100%" height="100%" style={{ position: "absolute" }}>
          {[96, 74, 52].map((r, i) => (
            <Circle key={r} cx={100} cy={100} r={r} fill={WHITE} fillOpacity={0.05 + i * 0.04} stroke={WHITE} strokeOpacity={0.22} strokeWidth={0.6} />
          ))}
        </Svg>
        <View className="rounded-2xl bg-onboard-chip p-4">
          <BrandMark size={72} />
        </View>
      </View>
    </View>
  );
}

/** The meeting illustration on a slightly tilted white card. */
function ConnectCard({ wide }: { wide: boolean }) {
  return (
    <View aria-hidden className="flex-1 items-center justify-center py-4">
      <View
        className="w-full max-w-[460px] gap-3 rounded-2xl bg-onboard-light-canvas p-4 shadow-overlay"
        style={{ transform: [{ rotate: wide ? "-4deg" : "-5deg" }] }}
      >
        <Image source={CONNECT} contentFit="contain" accessible={false} style={{ width: "100%", aspectRatio: 2742 / 1828 }} />
        <View className="flex-row items-center justify-between px-1 pb-1">
          <Text variant="h4" tone="light">
            Care, connected.
          </Text>
          <BrandMark size={28} />
        </View>
      </View>
    </View>
  );
}
