"use client";

import { useEffect, useState } from "react";

// La bandeja marca los avisos como leídos en el servidor, pero el contador
// vive en el layout, que no se vuelve a pedir al navegar: quedaba "Avisos 1"
// hasta recargar. La bandeja avisa con este evento y las barras lo apagan.
const EVENTO = "dale-cancha:avisos-leidos";

/** Va en la pantalla de Avisos: al mostrarse, avisa que ya se leyeron. */
export function AvisosLeidos() {
  useEffect(() => {
    window.dispatchEvent(new Event(EVENTO));
  }, []);
  return null;
}

/**
 * El contador que muestra una barra: 0 después de abrir Avisos, hasta que el
 * servidor mande un número distinto (llegó un aviso nuevo).
 */
export function useContadorAvisos(contador: number | undefined): number | undefined {
  const [leidoCon, setLeidoCon] = useState<number | undefined>(undefined);
  useEffect(() => {
    const apagar = () => setLeidoCon(contador);
    window.addEventListener(EVENTO, apagar);
    return () => window.removeEventListener(EVENTO, apagar);
  }, [contador]);
  if (contador === undefined) return undefined;
  return leidoCon !== undefined && leidoCon === contador ? 0 : contador;
}
