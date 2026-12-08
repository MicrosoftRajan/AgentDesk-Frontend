import type { ReactNode } from "react";

/* Web: each band is a compositor (transform) animation run by framer-motion, so there is no
   shared JS clock to provide. Blocks mounted together start together and stay in step. */
export function ShimmerClockProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
