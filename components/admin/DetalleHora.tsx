"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { agregarHora, alternarBloqueo, cambiarPrecio } from "@/app/admin/agenda/acciones-horario";
import { cancelarReservaManual, crearReservaManual } from "@/app/admin/reservas/manual-actions";
import { marcarAsistencia } from "@/app/admin/reservas/asistencia";
import { Aviso } from "@/components/shared/Aviso";
import { BotonConConfirmacion } from "@/components/shared/BotonConConfirmacion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { DURACIONES, HORAS_DEL_DIA, type HoraAgenda } from "@/lib/admin/horas";
import { yaEmpezoCR } from "@/lib/fecha";
import { formatearColones, formatearHora } from "@/lib/formato";
import { formatearTelefono } from "@/lib/telefono";
import type { ControlAccion } from "@/lib/hooks/useAccion";
import type { Asistencia } from "@/lib/types/database";

export function DetalleHora({ hora, accion }: { hora: HoraAgenda; accion: ControlAccion }) {
  const [modo, setModo] = useState<"acciones" | "anotar" | "precio">("acciones");
  const { pending, error, ejecutar } = accion;
  const r = hora.reserva;

  const bloquear = (si: boolean) =>
    ejecutar(
      () => alternarBloqueo(hora.canchaId, hora.slotId, si),
      () => alternarBloqueo(hora.canchaId, hora.slotId, !si)
    );

  if (modo === "anotar") {
    return (
      <Formulario
        error={error}
        pending={pending}
        boton="Guardar reserva"
        onEnviar={(datos) => ejecutar(() => crearReservaManual(datos))}
      >
        <input type="hidden" name="slot_id" value={hora.slotId} />
        <Campo id="cliente_nombre" etiqueta="Nombre">
          <Input id="cliente_nombre" name="cliente_nombre" required minLength={2} maxLength={80} autoComplete="off" autoFocus />
        </Campo>
        <Campo id="cliente_telefono" etiqueta="Teléfono (opcional)">
          <Input id="cliente_telefono" name="cliente_telefono" type="tel" autoComplete="off" />
        </Campo>
        <CampoPrecio id="monto" min={0} valor={hora.precio} />
      </Formulario>
    );
  }

  if (modo === "precio") {
    return (
      <Formulario
        error={error}
        pending={pending}
        boton="Guardar precio"
        onEnviar={(datos) =>
          ejecutar(() => cambiarPrecio(hora.canchaId, hora.slotId, Number(datos.get("precio"))))
        }
      >
        <CampoPrecio id="precio" valor={hora.precio} etiqueta="Precio de esta hora (₡)" autoFocus />
      </Formulario>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="text-[16px] text-neutral-800">
        {r ? (
          <>
            <p className="text-[18px] font-bold break-words text-foreground">{r.cliente}</p>
            <p>
              {formatearColones(r.monto)}
              {r.estado === "creada" && " · falta que mande el pago"}
            </p>
            {r.telefono && (
              <a href={`tel:${r.telefono}`} className="inline-flex min-h-11 items-center font-semibold text-terracota-700">
                {formatearTelefono(r.telefono)}
              </a>
            )}
          </>
        ) : (
          <p>{hora.estado === "disponible" ? `Libre · ${formatearColones(hora.precio)}` : hora.estado === "bloqueado" ? "Bloqueada: nadie la puede reservar." : "Apartada por un jugador."}</p>
        )}
      </div>

      {error && <Aviso tono="error">{error}</Aviso>}

      {!r && hora.estado === "disponible" && (
        <>
          <Button size="lg" disabled={pending} onClick={() => setModo("anotar")}>
            Anotar reserva
          </Button>
          <Button size="lg" variant="outline" disabled={pending} onClick={() => bloquear(true)}>
            {pending ? "Guardando…" : "Bloquear"}
          </Button>
          <Button size="lg" variant="outline" disabled={pending} onClick={() => setModo("precio")}>
            Cambiar precio
          </Button>
        </>
      )}
      {!r && hora.estado === "bloqueado" && (
        <Button size="lg" disabled={pending} onClick={() => bloquear(false)}>
          {pending ? "Guardando…" : "Desbloquear"}
        </Button>
      )}
      {r?.manual && r.estado === "confirmada" && !hora.empezo && (
        <BotonConConfirmacion
          size="lg"
          variant="outline"
          cargando={pending}
          titulo="¿Cancelar esta reserva?"
          descripcion="La hora vuelve a quedar libre en la app."
          textoConfirmar="Sí, cancelarla"
          textoCancelar="No, dejarla"
          onConfirmar={() =>
            ejecutar(async () => {
              await cancelarReservaManual(r.id);
              return { exito: "Reserva cancelada" };
            })
          }
        >
          Cancelar reserva
        </BotonConConfirmacion>
      )}
      {r?.estado === "confirmada" && hora.empezo && (
        <Llegada
          actual={r.asistencia}
          pending={pending}
          onMarcar={(a) =>
            ejecutar(async () => {
              await marcarAsistencia(r.id, a);
              return { exito: "Guardado" };
            })
          }
        />
      )}
    </div>
  );
}

function Llegada({ actual, pending, onMarcar }: { actual: Asistencia | null; pending: boolean; onMarcar: (a: Asistencia) => void }) {
  return (
    <div role="group" aria-label="¿Llegó?" className="flex flex-col gap-3">
      <p className="text-[18px] font-semibold">¿Llegó?</p>
      <div className="flex gap-2.5">
        <Button size="lg" variant="success" className="flex-1" disabled={pending} aria-pressed={actual === "llego"} onClick={() => onMarcar("llego")}>
          Llegó
        </Button>
        <Button size="lg" variant="outline" className="flex-1" disabled={pending} aria-pressed={actual === "no_llego"} onClick={() => onMarcar("no_llego")}>
          No llegó
        </Button>
      </div>
    </div>
  );
}

export function AgregarHora({
  canchaId,
  fecha,
  precioSugerido,
  accion,
}: {
  canchaId: string;
  fecha: string;
  precioSugerido?: number;
  accion: ControlAccion;
}) {
  const { pending, error, ejecutar } = accion;
  const horas = HORAS_DEL_DIA.filter((h) => !yaEmpezoCR(fecha, h));
  if (!horas.length) return <p className="text-[16px] text-neutral-800">Hoy ya no se pueden agregar horas.</p>;
  return (
    <Formulario
      error={error}
      pending={pending}
      boton="Agregar hora"
      onEnviar={(datos) => ejecutar(() => agregarHora(canchaId, fecha, datos))}
    >
      <Campo id="hora_inicio" etiqueta="Empieza">
        <SelectNativo id="hora_inicio" name="hora_inicio" defaultValue={horas.includes("18:00") ? "18:00" : horas[0]}>
          {horas.map((h) => (
            <option key={h} value={h}>
              {formatearHora(h)}
            </option>
          ))}
        </SelectNativo>
      </Campo>
      <Campo id="duracion" etiqueta="Dura">
        <SelectNativo id="duracion" name="duracion" defaultValue="60">
          {DURACIONES.map((d) => (
            <option key={d.minutos} value={d.minutos}>
              {d.texto}
            </option>
          ))}
        </SelectNativo>
      </Campo>
      <CampoPrecio id="precio" valor={precioSugerido} />
    </Formulario>
  );
}

function Formulario({
  children,
  error,
  pending,
  boton,
  onEnviar,
}: {
  children: ReactNode;
  error: string | null;
  pending: boolean;
  boton: string;
  onEnviar: (datos: FormData) => void;
}) {
  return (
    <form
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        onEnviar(new FormData(e.currentTarget));
      }}
      className="flex flex-col gap-4"
    >
      {children}
      {error && <Aviso tono="error">{error}</Aviso>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : boton}
      </Button>
    </form>
  );
}

function Campo({ id, etiqueta, children }: { id: string; etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      {children}
    </div>
  );
}

function CampoPrecio({ id, valor, min = 1, etiqueta = "Precio (₡)", autoFocus }: { id: string; valor?: number; min?: number; etiqueta?: string; autoFocus?: boolean }) {
  return (
    <Campo id={id} etiqueta={etiqueta}>
      <Input id={id} name={id} type="number" inputMode="numeric" min={min} step={1} required defaultValue={valor} autoFocus={autoFocus} />
    </Campo>
  );
}
