import { colorValue } from "@agentdesk/design-tokens";
import { animate, motion, useAnimationFrame, useMotionValue, type MotionValue } from "framer-motion";
import { useEffect, useReducer, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SHIELD_ON_TILE, shieldPaths, TILE } from "@/shared/brand/mark";
import { BrandMark, Text } from "@/shared/components/ui";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";

import {
  entranceMs,
  EXIT_MS,
  FILL_CREEP_MS,
  FILL_ENTER,
  FILL_ENTER_MS,
  FILL_FINISH_MS,
  FILL_HOLD,
  initialLaunch,
  LAUNCH_SSR_MARK,
  LAUNCH_STATUS,
  LAUNCH_STATUS_SLOW,
  LAUNCH_TAGLINE,
  launchMarkSize,
  launchReducer,
  SLOW_AFTER_MS,
  waterPath,
  WAVE_MS,
} from "./launch-model";
import type { LaunchScreenProps } from "./LaunchScreen";

/* Fixed brand colour for the water and the halo; the background follows the theme (bg-canvas). */
const WATER = colorValue("brand-glow", "light");

const rise: [number, number, number, number] = [0.2, 0, 0, 1];
const sine: [number, number, number, number] = [0.37, 0, 0.63, 1];
const settle: [number, number, number, number] = [0.33, 1, 0.68, 1];

/** Web twin of LaunchScreen.tsx (plan 61, revision 2): the same stages with framer-motion. */
export function LaunchScreen({ ready, onDone }: LaunchScreenProps) {
  const reduce = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The server renders this screen too, but has no window size. Server and first client render
  // share a fixed size; the real one follows on mount, while everything is still at opacity 0.
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- plan 77 Q1: switch to the real size only after mount, so server and first client render match.
  useEffect(() => setMounted(true), []);
  const size = mounted ? launchMarkSize(width, height) : LAUNCH_SSR_MARK;
  const halo = size * 2.6;
  const [state, dispatch] = useReducer(launchReducer, initialLaunch);
  const level = useMotionValue(0);

  useEffect(() => {
    if (ready) dispatch({ type: "ready" });
  }, [ready]);

  useEffect(() => {
    const entered = setTimeout(() => dispatch({ type: "entered" }), entranceMs(reduce));
    const slow = setTimeout(() => dispatch({ type: "slow" }), SLOW_AFTER_MS);
    return () => {
      clearTimeout(entered);
      clearTimeout(slow);
    };
  }, [reduce]);

  // Water: rises quickly, then creeps toward FILL_HOLD while startup works. Never a percentage.
  useEffect(() => {
    if (reduce) {
      level.set(FILL_HOLD);
      return;
    }
    let creep: ReturnType<typeof animate> | undefined;
    const enter = animate(level, FILL_ENTER, { duration: FILL_ENTER_MS / 1000, delay: 0.2, ease: settle });
    void enter.then(() => {
      creep = animate(level, FILL_HOLD, { duration: FILL_CREEP_MS / 1000, ease: settle });
    });
    return () => {
      enter.stop();
      creep?.stop();
    };
  }, [reduce, level]);

  // Leaving: fill the shield to the top; the screen fade below waits FILL_FINISH_MS for it.
  useEffect(() => {
    if (state.phase !== "leaving") return;
    if (reduce) {
      level.set(1);
      return;
    }
    const finish = animate(level, 1, { duration: FILL_FINISH_MS / 1000, ease: settle });
    return () => finish.stop();
  }, [state.phase, reduce, level]);

  useEffect(() => {
    if (state.phase === "done") onDone();
  }, [state.phase, onDone]);

  const fade = (ms: number, delay = 0) => ({ duration: (reduce ? 200 : ms) / 1000, delay: reduce ? 0 : delay / 1000, ease: rise });
  const status = state.slow ? LAUNCH_STATUS_SLOW : LAUNCH_STATUS;
  const exitDelay = state.phase === "showing" || reduce ? 0 : FILL_FINISH_MS / 1000;

  return (
    <motion.div
      className="bg-canvas"
      role="progressbar"
      aria-label={`AgentDesk. ${status}`}
      aria-busy
      initial={{ opacity: 1 }}
      animate={{ opacity: state.phase === "showing" ? 1 : 0 }}
      transition={{ duration: EXIT_MS / 1000, delay: exitDelay, ease: rise }}
      onAnimationComplete={() => {
        if (state.phase === "leaving") dispatch({ type: "left" });
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        backgroundColor: "var(--color-canvas)",
        pointerEvents: state.phase === "showing" ? "auto" : "none",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <View
        className="flex-1 items-center justify-center"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom, paddingHorizontal: 24 }}
      >
        <View style={{ width: size, height: size }} className="items-center justify-center">
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={reduce ? { opacity: 0.2 } : { opacity: [0.18, 0.32] }}
            transition={reduce ? fade(400) : { duration: 1.2, ease: sine, repeat: Infinity, repeatType: "mirror", delay: 0.2 }}
            style={{
              position: "absolute",
              width: halo,
              height: halo,
              left: (size - halo) / 2,
              top: (size - halo) / 2,
              pointerEvents: "none",
              background: `radial-gradient(circle, ${WATER} 0%, ${WATER}59 45%, ${WATER}00 70%)`,
            }}
          />
          <motion.div
            initial={{ opacity: 0, scale: reduce ? 1 : 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={reduce ? fade(400) : { opacity: fade(400), scale: { type: "spring", damping: 26, stiffness: 260 } }}
          >
            <motion.div
              animate={reduce ? { y: 0 } : { y: [0, -3, 0] }}
              transition={reduce ? undefined : { duration: 3.2, ease: sine, repeat: Infinity, delay: 0.5 }}
              style={{ position: "relative", width: size, height: size }}
            >
              {/* After mount only: BrandMark's gradient ids (useId) differ between server and client. */}
              {mounted ? (
                <>
                  <BrandMark size={size} />
                  <ShieldWater size={size} level={level} still={reduce} />
                </>
              ) : null}
            </motion.div>
          </motion.div>
        </View>

        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={fade(400, 250)}
          style={{ marginTop: 28 }}
        >
          <Text variant="h3" className="text-center tracking-tight">
            AgentDesk
          </Text>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={fade(400, 330)}
          style={{ marginTop: 6 }}
        >
          <Text variant="body-sm" tone="secondary" className="font-inter-medium text-center">
            {LAUNCH_TAGLINE}
          </Text>
        </motion.div>
      </View>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={fade(400, 450)}
        style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 40, textAlign: "center" }}
      >
        <Text variant="caption" tone="tertiary" className="text-center">
          {status}
        </Text>
      </motion.div>
    </motion.div>
  );
}

/**
 * Blue water inside the white shield, over the unchanged BrandMark and clipped to the shield's own
 * paths (mark.ts). Paths update every frame through motion values, so React does not re-render.
 */
function ShieldWater({ size, level, still }: { size: number; level: MotionValue<number>; still: boolean }) {
  const back = useMotionValue(waterPath(level.get(), 0.35, 0.7, 1));
  const front = useMotionValue(waterPath(level.get(), 0));

  useAnimationFrame((time) => {
    const phase = still ? 0 : (time % WAVE_MS) / WAVE_MS;
    back.set(waterPath(level.get(), phase + 0.35, 0.7, 1));
    front.set(waterPath(level.get(), phase));
  });

  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox={`0 0 ${TILE} ${TILE}`}
      style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}
    >
      <defs>
        <clipPath id="launchShield">
          {shieldPaths.map((d) => (
            <path key={d} d={d} />
          ))}
        </clipPath>
      </defs>
      <g transform={SHIELD_ON_TILE}>
        <g clipPath="url(#launchShield)">
          <motion.path d={back} fill={WATER} fillOpacity={0.45} />
          <motion.path d={front} fill={WATER} />
        </g>
      </g>
    </svg>
  );
}
