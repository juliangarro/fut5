"use client";

import { useActionState } from "react";
import { guardarNegocio } from "./actions";
import type { DatosNegocio } from "@/lib/admin/perfilNegocio";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Aviso } from "@/components/shared/Aviso";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";

export function NegocioForm({ inicial }: { inicial: DatosNegocio | null }) {
  const [state, formAction, pending] = useActionState(guardarNegocio, undefined);
  return (
    <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nombre_negocio">Nombre del negocio</Label>
        <Input id="nombre_negocio" name="nombre_negocio" required maxLength={100} defaultValue={inicial?.nombre_negocio ?? ""} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="telefono_contacto">Teléfono de contacto</Label>
        <Input id="telefono_contacto" name="telefono_contacto" type="tel" defaultValue={inicial?.telefono_contacto ?? ""} placeholder="8888 7777" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email_contacto">Correo de contacto</Label>
        <Input id="email_contacto" name="email_contacto" type="email" defaultValue={inicial?.email_contacto ?? ""} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cedula">Cédula física o jurídica (opcional)</Label>
        <Input id="cedula" name="cedula" defaultValue={inicial?.cedula ?? ""} />
      </div>
      {state && "error" in state && <Aviso tono="error">{state.error}</Aviso>}
      {state && "exito" in state && <Aviso tono="exito">Datos del negocio guardados.</Aviso>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
