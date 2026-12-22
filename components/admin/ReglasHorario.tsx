"use client";

import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { crearRegla, eliminarRegla } from "@/app/admin/canchas/[canchaId]/slots/nueva/horarios-actions";
import { DIAS_SEMANA, describirDias } from "@/lib/admin/reglasHorario";
import { formatearColones, formatearRangoHoras } from "@/lib/formato";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { Button } from "@/components/ui/button";
import { Aviso } from "@/components/shared/Aviso";
import { BotonConConfirmacion } from "@/components/shared/BotonConConfirmacion";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";
import { useAvisoAlTerminar } from "@/lib/hooks/useAvisoAlTerminar";

type Regla = {
  id: string;
  dias_semana: number[];
  hora_inicio: string;
  hora_fin: string;
  duracion_bloque_minutos: number;
  precio: number;
};

export function ReglasHorario({ canchaId, reglas }: { canchaId: string; reglas: Regla[] }) {
  const [state, formAction, pending] = useActionState(crearRegla.bind(null, canchaId), undefined);
  const [borrando, startTransition] = useTransition();
  const avisar = useAvisoAlTerminar(borrando);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-[19px] font-bold">Horario semanal</h2>
        <p className="text-[15px] text-neutral-700">
          Definilo una vez: la app publica los horarios y los mantiene siempre 4 semanas adelante.
        </p>
      </div>

      {reglas.length > 0 && (
        <ul className="flex flex-col gap-2">
          {reglas.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 rounded-fila border border-border px-4 py-3">
              <span className="text-[15px]">
                <span className="font-bold">{describirDias(r.dias_semana)}</span> ·{" "}
                {formatearRangoHoras(r.hora_inicio, r.hora_fin)} · bloques de {r.duracion_bloque_minutos} min ·{" "}
                {formatearColones(r.precio)}
              </span>
              <BotonConConfirmacion
                variant="ghost"
                size="icon"
                aria-label="Borrar horario semanal"
                cargando={borrando}
                titulo="¿Borrar este horario semanal?"
                descripcion="Se quitan los horarios libres que generó. Las reservas ya hechas se mantienen."
                textoConfirmar="Borrar"
                onConfirmar={() =>
                  startTransition(async () => {
                    try {
                      await eliminarRegla(canchaId, r.id);
                      avisar("Horario semanal borrado. Las reservas ya hechas se mantienen.");
                    } catch {
                      toast.error("No se pudo borrar.");
                    }
                  })
                }
              >
                <Trash2 className="size-4" />
              </BotonConConfirmacion>
            </li>
          ))}
        </ul>
      )}

      <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-[15px] font-semibold">Días</legend>
          <div className="flex flex-wrap gap-2">
            {DIAS_SEMANA.map((d) => (
              <label
                key={d.valor}
                className="flex min-h-11 min-w-12 cursor-pointer items-center justify-center rounded-full border border-border px-3 text-[15px] has-checked:border-brand has-checked:bg-terracota-100 has-checked:font-bold"
              >
                <input type="checkbox" name="dias" value={d.valor} className="sr-only" />
                {d.corto}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="regla_inicio">Desde</Label>
            <Input id="regla_inicio" type="time" name="hora_inicio" required defaultValue="18:00" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="regla_fin">Hasta</Label>
            <Input id="regla_fin" type="time" name="hora_fin" required defaultValue="22:00" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="regla_duracion">Cada horario dura</Label>
            <SelectNativo id="regla_duracion" name="duracion" defaultValue="60">
              <option value="60">60 min</option>
              <option value="90">90 min</option>
              <option value="120">120 min</option>
            </SelectNativo>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="regla_precio">Precio (₡)</Label>
            <Input id="regla_precio" type="number" name="precio" min={500} step={500} required />
          </div>
        </div>
        {state && "error" in state && <Aviso tono="error">{state.error}</Aviso>}
        {state && "exito" in state && <Aviso tono="exito">{state.exito}</Aviso>}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Publicando…" : "Agregar horario semanal"}
        </Button>
      </form>
    </div>
  );
}
