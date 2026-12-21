"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { marcarAsistencia } from "./asistencia";
import { Button } from "@/components/ui/button";
import type { Asistencia } from "@/lib/types/database";

/** Dueño #N3: marcar si el cliente llegó a una reserva ya jugada. */
export function BotonAsistencia({ reservaId, actual }: { reservaId: string; actual: Asistencia | null }) {
  const [pending, startTransition] = useTransition();
  const marcar = (a: Asistencia) =>
    startTransition(async () => {
      try {
        await marcarAsistencia(reservaId, a);
      } catch {
        toast.error("No se pudo guardar.");
      }
    });
  return (
    <div className="flex gap-1.5" role="group" aria-label="¿Llegó?">
      <Button size="sm" variant={actual === "llego" ? "default" : "outline"} disabled={pending} onClick={() => marcar("llego")} aria-pressed={actual === "llego"}>
        Llegó
      </Button>
      <Button size="sm" variant={actual === "no_llego" ? "default" : "outline"} disabled={pending} onClick={() => marcar("no_llego")} aria-pressed={actual === "no_llego"}>
        No llegó
      </Button>
    </div>
  );
}
