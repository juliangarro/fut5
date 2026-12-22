"use client";

import { useSyncExternalStore } from "react";

const CONSULTA = "(min-width: 1024px)"; // mismo corte que `lg:` de Tailwind

/** true en pantallas anchas. En el servidor y al hidratar es false. */
export function useEsEscritorio(): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const mq = window.matchMedia(CONSULTA);
      mq.addEventListener("change", avisar);
      return () => mq.removeEventListener("change", avisar);
    },
    () => window.matchMedia(CONSULTA).matches,
    () => false
  );
}
