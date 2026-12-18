"use client";

import { useState, useTransition } from "react";
import { bloquearSlot, desbloquearSlot, eliminarSlot } from "@/app/admin/canchas/[canchaId]/slots/nueva/actions";
import { accionesDeSlot } from "@/lib/accionesSlot";
import type { EstadoSlot } from "@/lib/types/database";
import { Button } from "@/components/ui/button";
import { Aviso } from "@/components/shared/Aviso";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

export function AccionesSlot({
  canchaId,
  slotId,
  estado,
  descripcion,
}: {
  canchaId: string;
  slotId: string;
  estado: EstadoSlot;
  descripcion: string;
}) {
  const acciones = accionesDeSlot(estado);
  const [pending, startTransition] = useTransition();
  const [confirmando, setConfirmando] = useState<"bloquear" | "eliminar" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!acciones.bloquear && !acciones.desbloquear && !acciones.eliminar) return null;

  function ejecutar(accion: () => Promise<{ ok: true } | { error: string }>) {
    setError(null);
    startTransition(async () => {
      const resultado = await accion();
      if ("error" in resultado) setError(resultado.error);
      setConfirmando(null);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {acciones.bloquear && (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => setConfirmando("bloquear")}>
            Bloquear
          </Button>
        )}
        {acciones.desbloquear && (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => ejecutar(() => desbloquearSlot(canchaId, slotId))}
          >
            Desbloquear
          </Button>
        )}
        {acciones.eliminar && (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => setConfirmando("eliminar")}>
            Eliminar
          </Button>
        )}
      </div>
      {error && <Aviso tono="error">{error}</Aviso>}
      <ConfirmDialog
        open={confirmando !== null}
        onOpenChange={(abierto) => !abierto && setConfirmando(null)}
        titulo={confirmando === "eliminar" ? "¿Eliminar este horario?" : "¿Bloquear este horario?"}
        descripcion={
          confirmando === "eliminar"
            ? `${descripcion}. Deja de aparecer para los futboleros.`
            : `${descripcion}. Nadie lo va a poder reservar hasta que lo desbloquees.`
        }
        textoConfirmar={confirmando === "eliminar" ? "Eliminar" : "Bloquear"}
        cargando={pending}
        onConfirmar={() =>
          ejecutar(() =>
            confirmando === "eliminar" ? eliminarSlot(canchaId, slotId) : bloquearSlot(canchaId, slotId)
          )
        }
      />
    </div>
  );
}
