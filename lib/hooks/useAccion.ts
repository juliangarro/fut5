"use client";

import { useState, useTransition } from "react";
import { useAvisoAlTerminar } from "@/lib/hooks/useAvisoAlTerminar";

export type Resultado = { error: string } | { exito: string };
export type Accion = () => Promise<Resultado>;

/**
 * Corre una server action que devuelve { error } o { exito }. El aviso (con
 * "Deshacer" si se pasa) y `alListo` salen junto con el cambio en pantalla.
 * Vive en el componente que queda montado, no en el detalle que se cierra.
 */
export function useAccion(alListo: () => void) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const avisar = useAvisoAlTerminar(pending);

  function ejecutar(accion: Accion, deshacer?: Accion) {
    setError(null);
    startTransition(async () => {
      const r = await accion().catch((): Resultado => ({ error: "No se pudo guardar. Revisá tu conexión e intentá de nuevo." }));
      startTransition(() => {
        if ("error" in r) return setError(r.error);
        avisar(r.exito, deshacer && (() => ejecutar(deshacer)));
        alListo();
      });
    });
  }

  return { pending, error, limpiarError: () => setError(null), ejecutar };
}

export type ControlAccion = Pick<ReturnType<typeof useAccion>, "pending" | "error" | "ejecutar">;
