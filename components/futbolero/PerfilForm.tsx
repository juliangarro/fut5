"use client";

import { useActionState } from "react";
import { actualizarPerfil } from "@/app/futbolero/perfil/actions";
import { POSICIONES, type DatosPerfil } from "@/lib/perfil";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { Button } from "@/components/ui/button";
import { Aviso } from "@/components/shared/Aviso";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";
import { formatearTelefono } from "@/lib/telefono";

export function PerfilForm({ inicial }: { inicial: DatosPerfil }) {
  const [state, formAction, pending] = useActionState(actualizarPerfil, undefined);

  return (
    <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nombre">Nombre</Label>
        <Input id="nombre" name="nombre" defaultValue={inicial.nombre} required maxLength={80} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="telefono">Teléfono (opcional)</Label>
        <Input id="telefono" name="telefono" type="tel" inputMode="tel" defaultValue={formatearTelefono(inicial.telefono)} placeholder="8888 1234" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="posicion">Posición en la que jugás</Label>
        <SelectNativo id="posicion" name="posicion" defaultValue={inicial.posicion ?? ""}>
          <option value="">Sin definir</option>
          {POSICIONES.map((p) => (
            <option key={p.valor} value={p.valor}>
              {p.etiqueta}
            </option>
          ))}
        </SelectNativo>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="visibilidad_perfil">¿Quién ve tu perfil?</Label>
        <SelectNativo id="visibilidad_perfil" name="visibilidad_perfil" defaultValue={inicial.visibilidad_perfil}>
          <option value="amigos">Solo mis amigos</option>
          <option value="publico">Cualquier jugador</option>
        </SelectNativo>
      </div>

      <label className="flex items-center gap-3 text-[15px]">
        <input type="checkbox" name="avisos_por_correo" defaultChecked={inicial.avisos_por_correo} className="size-5 accent-brand" />
        Recibir también por correo los avisos de mis reservas
      </label>

      {state && "error" in state && <Aviso tono="error">{state.error}</Aviso>}
      {state && "exito" in state && <Aviso tono="exito">Perfil guardado.</Aviso>}

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
