"use client";

import { useActionState } from "react";
import { crearPartido } from "@/app/futbolero/equipos/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Aviso } from "@/components/shared/Aviso";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";

export function AsociarEquipoForm({ reservaId, equipos }: { reservaId: string; equipos: { id: string; nombre: string }[] }) {
  const [state, formAction, pending] = useActionState(crearPartido.bind(null, reservaId), undefined);
  return (
    <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-3">
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="equipo_id">Equipo</Label>
          <select id="equipo_id" name="equipo_id" required className="h-11 rounded-fila border border-border bg-background px-3 text-base">
            {equipos.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="flex w-24 flex-col gap-1.5">
          <Label htmlFor="cupo">Jugadores</Label>
          <Input id="cupo" name="cupo" type="number" min={2} max={30} defaultValue={10} />
        </div>
      </div>
      {state?.error && <Aviso tono="error">{state.error}</Aviso>}
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Pedir confirmación al equipo"}
      </Button>
    </form>
  );
}
