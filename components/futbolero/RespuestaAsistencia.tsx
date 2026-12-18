"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { responderAsistencia } from "@/app/futbolero/equipos/actions";
import { Button } from "@/components/ui/button";

export function RespuestaAsistencia({ partidoId, actual, rutas }: { partidoId: string; actual: boolean | null; rutas: string[] }) {
  const [pending, startTransition] = useTransition();
  const responder = (va: boolean) =>
    startTransition(async () => {
      try {
        await responderAsistencia(partidoId, va, rutas);
      } catch {
        toast.error("No se pudo guardar tu respuesta.");
      }
    });
  return (
    <div className="flex gap-2" role="group" aria-label="¿Vas al partido?">
      <Button size="sm" variant={actual === true ? "default" : "outline"} disabled={pending} onClick={() => responder(true)} aria-pressed={actual === true}>
        Voy
      </Button>
      <Button size="sm" variant={actual === false ? "default" : "outline"} disabled={pending} onClick={() => responder(false)} aria-pressed={actual === false}>
        No voy
      </Button>
    </div>
  );
}
