"use client";

import { useActionState } from "react";
import { guardarSeccion } from "./actions";
import type { SeccionCancha } from "@/lib/admin/seccionesCancha";
import { AMENIDADES_DISPONIBLES, type AmenidadKey } from "@/lib/amenidades";
import { formatearTelefono } from "@/lib/telefono";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";
import { CamposLocalidad } from "@/components/admin/CamposLocalidad";
import { Aviso } from "@/components/shared/Aviso";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function FormSeccion({
  canchaId,
  seccion,
  cancha,
}: {
  canchaId: string;
  seccion: Exclude<SeccionCancha, "fotos">;
  cancha: {
    nombre: string;
    numero_sinpe: string;
    descripcion: string | null;
    politica_cancelacion: string | null;
    amenidades: AmenidadKey[];
    provincia: string | null;
    canton: string | null;
  };
}) {
  const [state, formAction, pending] = useActionState(guardarSeccion.bind(null, canchaId, seccion), undefined);

  return (
    <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-4">
      {seccion === "sinpe" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="numero_sinpe">Número al que te pagan por SINPE Móvil</Label>
          <Input id="numero_sinpe" name="numero_sinpe" type="tel" required defaultValue={formatearTelefono(cancha.numero_sinpe)} />
        </div>
      )}
      {seccion === "nombre" && (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nombre">Nombre</Label>
            <Input id="nombre" name="nombre" required defaultValue={cancha.nombre} />
          </div>
          <CamposLocalidad provincia={cancha.provincia} canton={cancha.canton} />
        </>
      )}
      {seccion === "descripcion" && (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="descripcion">Descripción</Label>
            <Textarea id="descripcion" name="descripcion" rows={3} defaultValue={cancha.descripcion ?? ""} />
          </div>
          <fieldset>
            <legend className="mb-2 text-[15px] font-semibold">Servicios</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {AMENIDADES_DISPONIBLES.map((a) => (
                <Label
                  key={a.key}
                  className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-fila border border-border px-4 py-2 text-[16px] has-data-checked:border-primary has-data-checked:bg-accent"
                >
                  <Checkbox name="amenidades" value={a.key} defaultChecked={cancha.amenidades.includes(a.key)} />
                  {a.label}
                </Label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="politica_cancelacion">Política de cancelación</Label>
            <Textarea id="politica_cancelacion" name="politica_cancelacion" rows={2} defaultValue={cancha.politica_cancelacion ?? ""} />
          </div>
        </>
      )}
      {state?.error && <Aviso tono="error">{state.error}</Aviso>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
