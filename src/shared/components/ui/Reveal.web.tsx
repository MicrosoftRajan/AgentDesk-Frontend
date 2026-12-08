import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { curves, motion as tokens } from "@/shared/theme";

export function Reveal({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : tokens.slow / 1000, ease: curves.emphasized }}
      style={{ display: "flex", flex: 1, flexDirection: "column", width: "100%", minHeight: 0 }}
    >
      {children}
    </motion.div>
  );
}
