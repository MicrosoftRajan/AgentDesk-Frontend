import { useEffect, useState } from "react";

/** The current instant, refreshed every `ms`, so "pending" and "upcoming" drop visits once they start. */
export function useNow(ms = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
