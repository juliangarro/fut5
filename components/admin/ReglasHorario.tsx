"use client";

import { useActionState, useState, useTransition } from "react";
import { Repeat } from "lucide-react";
import {
  crearRegla,
  cambiarActivaRegla,
  eliminarRegla,
} from "@/app/admin/canchas/[canchaId]/slots/nueva/reglas-actions";
import { DIAS_SEMANA, DURACIONES_PERMITIDAS, describirDias } from "@/lib/reglasHorario";
import { formatearColones, formatearRangoHoras } from "@/lib/formato";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Aviso } from "@/components/shared/Aviso";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

export type ReglaListada = {
  id: string;
  dias_semana: number[];
  hora_inicio: string;
  hora_fin: string;
  duracion_bloque_minutos: number;
  precio: number;
  activa: boolean;
};

export function NuevaReglaForm({ canchaId }: { canchaId: string }) {
  const [state, formAction, pending] = useActionState(crearRegla.bind(null, canchaId), undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[15px] font-semibold">Días</legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {DIAS_SEMANA.map((d) => (
            <Label
              key={d.valor}
              className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-fila border border-border px-2 py-2 text-[16px] has-data-checked:border-primary has-data-checked:bg-accent"
            >
              <Checkbox name="dias" value={String(d.valor)} />
              {d.corto}
            </Label>
          ))}
        </div>
      </fieldset>
      <div className="flex gap-4">
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="regla_hora_inicio">Desde</Label>
          <Input id="regla_hora_inicio" type="time" name="hora_inicio" required />
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="regla_hora_fin">Hasta</Label>
          <Input id="regla_hora_fin" type="time" name="hora_fin" required />
        </div>
      </div>
      <div className="flex gap-4">
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="regla_duracion">Duración de cada partido</Label>
          <select
            id="regla_duracion"
            name="duracion"
            defaultValue="60"
            className="h-[52px] w-full rounded-full border border-input bg-card px-3.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {DURACIONES_PERMITIDAS.map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="regla_precio">Precio (₡)</Label>
          <Input id="regla_precio" type="number" name="precio" min="1" step="1" required />
        </div>
      </div>
      {state && "error" in state && <Aviso tono="error">{state.error}</Aviso>}
      {state && "exito" in state && <Aviso tono="exito">{state.exito}</Aviso>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Crear horario recurrente"}
      </Button>
    </form>
  );
}

export function ListaReglas({ canchaId, reglas }: { canchaId: string; reglas: ReglaListada[] }) {
  if (reglas.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {reglas.map((regla) => (
        <FilaRegla key={regla.id} canchaId={canchaId} regla={regla} />
      ))}
    </ul>
  );
}

function FilaRegla({ canchaId, regla }: { canchaId: string; regla: ReglaListada }) {
  const [pending, startTransition] = useTransition();
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function ejecutar(accion: () => Promise<{ error: string } | { ok: true }>) {
    setError(null);
    startTransition(async () => {
      const resultado = await accion();
      if ("error" in resultado) setError(resultado.error);
      else setConfirmando(false);
    });
  }

  return (
    <li>
      <Card className="flex flex-col gap-3 px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Repeat className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <p className="text-[15px]">
              <span className="font-semibold">{describirDias(regla.dias_semana)}</span> ·{" "}
              {formatearRangoHoras(regla.hora_inicio, regla.hora_fin)} · bloques de {regla.duracion_bloque_minutos} min
              · {formatearColones(regla.precio)}
            </p>
          </div>
          <Badge variant={regla.activa ? "outline" : "secondary"}>{regla.activa ? "activa" : "pausada"}</Badge>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => ejecutar(() => cambiarActivaRegla(canchaId, regla.id, !regla.activa))}
          >
            {regla.activa ? "Pausar" : "Reanudar"}
          </Button>
          <Button variant="outline" size="sm" disabled={pending} onClick={() => setConfirmando(true)}>
            Eliminar
          </Button>
        </div>
        {error && <Aviso tono="error">{error}</Aviso>}
      </Card>
      <ConfirmDialog
        open={confirmando}
        onOpenChange={setConfirmando}
        titulo="¿Eliminar este horario recurrente?"
        descripcion="Se borran los horarios futuros que todavía están libres. Los que ya tienen reservas quedan como están."
        textoConfirmar="Eliminar"
        cargando={pending}
        onConfirmar={() => ejecutar(() => eliminarRegla(canchaId, regla.id))}
      />
    </li>
  );
}
