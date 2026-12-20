"use client";

import { useActionState, useMemo, useState } from "react";
import { crearReservaManual } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Aviso } from "@/components/shared/Aviso";
import { formatearColones, formatearDiaCorto, formatearRangoHoras } from "@/lib/formato";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";

type SlotLibre = { id: string; cancha_id: string; fecha: string; hora_inicio: string; hora_fin: string; precio: number };

const CLASE_SELECT = "h-11 rounded-fila border border-border bg-background px-3 text-base";

export function FormReservaManual({
  canchas,
  slots,
  hoyISO,
}: {
  canchas: { id: string; nombre: string }[];
  slots: SlotLibre[];
  hoyISO: string;
}) {
  const [state, formAction, pending] = useActionState(crearReservaManual, undefined);
  const [canchaId, setCanchaId] = useState(canchas[0]?.id ?? "");
  const [slotId, setSlotId] = useState("");
  const delaCancha = useMemo(() => slots.filter((s) => s.cancha_id === canchaId), [slots, canchaId]);
  const slot = delaCancha.find((s) => s.id === slotId);

  return (
    <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-4">
      {canchas.length > 1 && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cancha">Cancha</Label>
          <select
            id="cancha"
            value={canchaId}
            onChange={(e) => {
              setCanchaId(e.target.value);
              setSlotId("");
            }}
            className={CLASE_SELECT}
          >
            {canchas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="slot_id">Horario libre</Label>
        <select id="slot_id" name="slot_id" required value={slotId} onChange={(e) => setSlotId(e.target.value)} className={CLASE_SELECT}>
          <option value="">{delaCancha.length ? "Elegí un horario…" : "No hay horarios libres en los próximos 30 días"}</option>
          {delaCancha.map((s) => (
            <option key={s.id} value={s.id}>
              {formatearDiaCorto(s.fecha, hoyISO)} · {formatearRangoHoras(s.hora_inicio, s.hora_fin)} · {formatearColones(s.precio)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cliente_nombre">Nombre del cliente</Label>
        <Input id="cliente_nombre" name="cliente_nombre" required maxLength={80} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cliente_telefono">Teléfono del cliente (opcional)</Label>
        <Input id="cliente_telefono" name="cliente_telefono" type="tel" placeholder="8888 1111" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="monto">Monto acordado (₡)</Label>
        <Input id="monto" name="monto" type="number" min={0} step={500} required key={slot?.id} defaultValue={slot?.precio ?? ""} />
      </div>
      {state?.error && <Aviso tono="error">{state.error}</Aviso>}
      <Button type="submit" size="lg" disabled={pending || !slotId}>
        {pending ? "Guardando…" : "Guardar reserva"}
      </Button>
    </form>
  );
}
