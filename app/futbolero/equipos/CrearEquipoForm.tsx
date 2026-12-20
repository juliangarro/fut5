"use client";

import { useActionState } from "react";
import { crearEquipo } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Aviso } from "@/components/shared/Aviso";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";

export function CrearEquipoForm() {
  const [state, formAction, pending] = useActionState(crearEquipo, undefined);
  return (
    <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nombre">Nombre</Label>
        <Input id="nombre" name="nombre" required maxLength={50} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="descripcion">Descripción (opcional)</Label>
        <Textarea id="descripcion" name="descripcion" rows={2} maxLength={300} />
      </div>
      {state?.error && <Aviso tono="error">{state.error}</Aviso>}
      <Button type="submit" disabled={pending}>
        {pending ? "Creando…" : "Crear equipo"}
      </Button>
    </form>
  );
}
