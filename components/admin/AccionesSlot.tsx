"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { alternarBloqueo, cambiarPrecio } from "@/app/admin/canchas/[canchaId]/slots/nueva/horarios-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EstadoSlot } from "@/lib/types/database";
import { useAvisoAlTerminar } from "@/lib/hooks/useAvisoAlTerminar";

/** Bloquear/desbloquear y cambiar precio de un horario libre (dueño #N2, odd S10). */
export function AccionesSlot({ canchaId, slotId, estado, precio }: { canchaId: string; slotId: string; estado: EstadoSlot; precio: number }) {
  const [pending, startTransition] = useTransition();
  const [editando, setEditando] = useState(false);
  const [nuevoPrecio, setNuevoPrecio] = useState(String(precio));
  const avisar = useAvisoAlTerminar(pending);

  if (estado !== "disponible" && estado !== "bloqueado") return null;

  const ejecutar = (fn: () => Promise<void>, ok: string) =>
    startTransition(async () => {
      try {
        await fn();
        avisar(ok);
        setEditando(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "No se pudo guardar.");
      }
    });

  if (editando) {
    return (
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          ejecutar(() => cambiarPrecio(canchaId, slotId, Number(nuevoPrecio)), "Precio actualizado.");
        }}
      >
        <Input
          aria-label="Precio nuevo"
          type="number"
          min={500}
          step={500}
          value={nuevoPrecio}
          onChange={(e) => setNuevoPrecio(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditando(false);
          }}
          autoFocus
          className="h-9 w-28"
        />
        <Button type="submit" size="sm" disabled={pending}>
          Guardar
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => {
            setNuevoPrecio(String(precio));
            setEditando(false);
          }}
        >
          Cancelar
        </Button>
      </form>
    );
  }

  return (
    <div className="flex gap-1.5">
      <Button variant="ghost" size="sm" disabled={pending} onClick={() => setEditando(true)}>
        Precio
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          ejecutar(
            () => alternarBloqueo(canchaId, slotId, estado === "disponible"),
            estado === "disponible" ? "Horario bloqueado." : "Horario disponible otra vez."
          )
        }
      >
        {estado === "disponible" ? "Bloquear" : "Desbloquear"}
      </Button>
    </div>
  );
}
