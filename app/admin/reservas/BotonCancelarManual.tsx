"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { cancelarReservaManual } from "./manual-actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";

export function BotonCancelarManual({ reservaId }: { reservaId: string }) {
  const [abierto, setAbierto] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const searchParams = useSearchParams();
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
        descripcion="La hora vuelve a quedar libre en la app."
        textoConfirmar="Sí, cancelarla"
        textoCancelar="No, dejarla"
        onConfirmar={() =>
          startTransition(async () => {
            try {
              await cancelarReservaManual(reservaId);
              setAbierto(false);
              // Reemplaza el aviso "Reserva agregada" de una alta anterior y
              // conserva el rango y la cancha que el dueño tenía filtrados.
              const params = new URLSearchParams();
              const rango = searchParams.get("rango");
              const cancha = searchParams.get("cancha");
              if (rango) params.set("rango", rango);
              if (cancha) params.set("cancha", cancha);
              params.set("cancelada", "1");
              router.replace(`/admin/reservas?${params.toString()}`);
            } catch {
              toast.error("No se pudo cancelar la reserva.");
            }
          })
        }
      />
    </>
  );
}
