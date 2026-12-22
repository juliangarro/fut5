"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

/**
 * Aviso de éxito que sale cuando la transición terminó de pintar, no cuando
 * volvió la server action. Sin esto, "Horario bloqueado." aparecía casi un
 * segundo antes de que la tarjeta dejara de decir "Libre" (medido en staging:
 * aviso a los 0,68 s, tarjeta a los 1,52 s).
 */
export function useAvisoAlTerminar(pending: boolean) {
  const mensaje = useRef<{ texto: string; deshacer?: () => void } | null>(null);
  useEffect(() => {
    if (!pending && mensaje.current) {
      const { texto, deshacer } = mensaje.current;
      toast.success(texto, deshacer ? { action: { label: "Deshacer", onClick: deshacer } } : undefined);
      mensaje.current = null;
    }
  }, [pending]);
  return (texto: string, deshacer?: () => void) => {
    mensaje.current = { texto, deshacer };
  };
}
