"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cancelarReservaManual } from "./nueva/actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";

export function BotonCancelarManual({ reservaId }: { reservaId: string }) {
  const [abierto, setAbierto] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setAbierto(true)} disabled={pending}>
        Cancelar
      </Button>
      <ConfirmDialog
        open={abierto}
        onOpenChange={setAbierto}
        cargando={pending}
        titulo="¿Cancelar esta reserva?"
        descripcion="El horario vuelve a quedar libre en la app."
        textoConfirmar="Sí, cancelar"
        textoCancelar="No"
        onConfirmar={() =>
          startTransition(async () => {
            try {
              await cancelarReservaManual(reservaId);
              setAbierto(false);
            } catch {
              toast.error("No se pudo cancelar la reserva.");
            }
          })
        }
      />
    </>
  );
}
