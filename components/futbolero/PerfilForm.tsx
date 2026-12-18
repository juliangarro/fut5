"use client";

import { useActionState } from "react";
import { actualizarPerfil } from "@/app/futbolero/perfil/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Aviso } from "@/components/shared/Aviso";

export function PerfilForm({ nombre, telefono }: { nombre: string; telefono: string | null }) {
  const [state, formAction, pending] = useActionState(actualizarPerfil, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="perfil_nombre">Nombre</Label>
        <Input id="perfil_nombre" name="nombre" required maxLength={80} defaultValue={nombre} autoComplete="name" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="perfil_telefono">Teléfono (opcional)</Label>
        <Input
          id="perfil_telefono"
          name="telefono"
          type="tel"
          inputMode="tel"
          placeholder="8888 1234"
          defaultValue={telefono ?? ""}
          autoComplete="tel-national"
        />
      </div>
      {state && "error" in state && <Aviso tono="error">{state.error}</Aviso>}
      {state && "exito" in state && <Aviso tono="exito">Cambios guardados.</Aviso>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Guardar cambios"}
      </Button>
    </form>
  );
}
