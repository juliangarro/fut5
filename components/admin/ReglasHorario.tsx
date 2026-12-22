"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { crearRegla, eliminarRegla } from "@/app/admin/agenda/acciones-horario";
import { DIAS_SEMANA, describirDias } from "@/lib/admin/reglasHorario";
import { DURACIONES, HORAS_DEL_DIA, textoDuracion } from "@/lib/admin/horas";
import { formatearColones, formatearHora } from "@/lib/formato";
import { useAccion } from "@/lib/hooks/useAccion";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { Button } from "@/components/ui/button";
import { Aviso } from "@/components/shared/Aviso";
import { BotonConConfirmacion } from "@/components/shared/BotonConConfirmacion";
import { HojaInferior } from "@/components/shared/HojaInferior";

type Regla = {
  id: string;
  dias_semana: number[];
  hora_inicio: string;
  hora_fin: string;
  duracion_bloque_minutos: number;
  precio: number;
};

/** El horario de la semana como renglones; el formulario solo aparece al agregar. */
export function ReglasHorario({ canchaId, reglas }: { canchaId: string; reglas: Regla[] }) {
  const [abierta, setAbierta] = useState(false);
  const { pending, error, limpiarError, ejecutar } = useAccion(() => setAbierta(false));
  const abrir = (si: boolean) => {
    limpiarError();
    if (si) toast.dismiss();
    setAbierta(si);
  };

  return (
    <section className="flex flex-col gap-3 rounded-panel bg-card px-5 py-5">
      <h2 className="text-[19px] font-bold">Horario de la semana</h2>

      {reglas.length === 0 ? (
        <p className="text-[16px] text-neutral-800">Agregá los días y las horas en que alquilás. Las horas aparecen solas en la agenda.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {reglas.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[17px]">
                <span className="font-semibold">{describirDias(r.dias_semana)}</span>
                <br />
                <span className="text-[16px] text-neutral-800">
                  {formatearHora(r.hora_inicio)} a {formatearHora(r.hora_fin)} · {formatearColones(r.precio)}
                  {r.duracion_bloque_minutos !== 60 && ` · partidos de ${textoDuracion(r.duracion_bloque_minutos)}`}
                </span>
              </span>
              <BotonConConfirmacion
                variant="ghost"
                size="icon"
                aria-label={`Borrar el horario de ${describirDias(r.dias_semana).toLowerCase()}`}
                cargando={pending}
                titulo="¿Borrar este horario?"
                descripcion="Se quitan de la agenda las horas libres. Las reservas ya hechas se mantienen."
                textoConfirmar="Sí, borrarlo"
                textoCancelar="No, dejarlo"
                onConfirmar={() => ejecutar(() => eliminarRegla(canchaId, r.id))}
              >
                <Trash2 className="size-5" />
              </BotonConConfirmacion>
            </li>
          ))}
        </ul>
      )}
      {error && !abierta && <Aviso tono="error">{error}</Aviso>}
      <Button variant="outline" size="lg" onClick={() => abrir(true)}>
        Agregar horario
      </Button>

      <HojaInferior titulo="Agregar horario" abierta={abierta} onCerrar={() => abrir(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const datos = new FormData(e.currentTarget);
            ejecutar(() => crearRegla(canchaId, datos));
          }}
          className="flex flex-col gap-4"
        >
          <fieldset>
            <legend className="mb-2 text-[15px] font-semibold">Días</legend>
            <div className="grid grid-cols-7 gap-1.5">
              {DIAS_SEMANA.map((d) => (
                <label
                  key={d.valor}
                  className="flex h-12 cursor-pointer items-center justify-center rounded-thumb border border-border text-[15px] has-checked:border-brand has-checked:bg-terracota-100 has-checked:font-bold has-focus-visible:outline-solid has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
                >
                  <input type="checkbox" name="dias" value={d.valor} aria-label={d.largo} className="sr-only" />
                  <span aria-hidden="true">{d.corto}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <CampoHora id="regla_inicio" name="hora_inicio" etiqueta="Desde" valor="18:00" />
            <CampoHora id="regla_fin" name="hora_fin" etiqueta="Hasta" valor="22:00" />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="regla_duracion">Cada partido</Label>
              <SelectNativo id="regla_duracion" name="duracion" defaultValue="60">
                {DURACIONES.map((d) => (
                  <option key={d.minutos} value={d.minutos}>
                    {d.texto}
                  </option>
                ))}
              </SelectNativo>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="regla_precio">Precio (₡)</Label>
              <Input id="regla_precio" type="number" inputMode="numeric" name="precio" min={1} step={1} required />
            </div>
          </div>
          {error && <Aviso tono="error">{error}</Aviso>}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Guardando…" : "Guardar horario"}
          </Button>
        </form>
      </HojaInferior>
    </section>
  );
}

function CampoHora({ id, name, etiqueta, valor }: { id: string; name: string; etiqueta: string; valor: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <SelectNativo id={id} name={name} defaultValue={valor}>
        {HORAS_DEL_DIA.map((h) => (
          <option key={h} value={h}>
            {formatearHora(h)}
          </option>
        ))}
      </SelectNativo>
    </div>
  );
}
