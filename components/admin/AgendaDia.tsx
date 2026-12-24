"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";
import Link from "@/components/shared/Enlace";
import { HojaInferior } from "@/components/shared/HojaInferior";
import { claseChip } from "@/components/admin/chips";
import { AgregarHora, DetalleHora } from "@/components/admin/DetalleHora";
import { enRangoDeAgenda, esFechaValida, etiquetaDia, horasVisibles, type HoraAgenda } from "@/lib/admin/horas";
import { sumarDiasCR } from "@/lib/fecha";
import { HoraFila } from "@/components/admin/HoraFila";
import { formatearColones, formatearFechaLarga, formatearHora, primeraMayuscula } from "@/lib/formato";
import { useEsEscritorio } from "@/lib/hooks/useEsEscritorio";
import { useAccion } from "@/lib/hooks/useAccion";
import { cn } from "@/lib/utils";

const AGREGAR = "agregar";

/**
 * Agenda del dueño: un día y una cancha a la vez. El día y la cancha viven en
 * la dirección (?dia=&cancha=), y como la página ya trajo la semana, pasar de
 * uno a otro no espera al servidor.
 */
export function AgendaDia({
  canchas,
  horas,
  fechas,
  hoy,
}: {
  canchas: { id: string; nombre: string }[];
  horas: HoraAgenda[];
  /** Días que ya vienen en `horas`. */
  fechas: string[];
  hoy: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [cargandoDia, iniciarCambio] = useTransition();
  const escritorio = useEsEscritorio();
  // Id de la hora abierta, o AGREGAR para el formulario de hora nueva.
  const canchaId = canchas.find((c) => c.id === params.get("cancha"))?.id ?? canchas[0].id;
  const pedido = params.get("dia");
  const dia = esFechaValida(pedido) && enRangoDeAgenda(pedido, hoy) ? pedido : hoy;

  const visibles = horasVisibles(horas, canchaId, dia);
  // Desde Inicio, la lista de reservas o un cliente se llega con la hora ya
  // elegida (?hora=18:00): se abre sola. Un pago por revisar se abre en Pagos.
  const [abierto, setAbierto] = useState<string | null>(() => {
    const pedida = params.get("hora");
    return (pedida && visibles.find((h) => h.horaInicio.startsWith(pedida) && h.reserva?.estado !== "pendiente_validacion")?.slotId) || null;
  });
  const hora = visibles.find((h) => h.slotId === abierto);
  const agregando = abierto === AGREGAR;
  const accion = useAccion(() => {
    setAbierto(null);
    quitarHoraDeLaDireccion();
  });
  const abrir = (id: string | null) => {
    // En el teléfono el aviso anterior taparía los botones de la hoja.
    if (id) toast.dismiss();
    accion.limpiarError();
    setAbierto(id);
    quitarHoraDeLaDireccion();
  };
  const cerrar = () => abrir(null);

  function irA(cambio: { dia?: string; cancha?: string }) {
    const destino = cambio.dia ?? dia;
    const nuevos = new URLSearchParams({ dia: destino, cancha: cambio.cancha ?? canchaId });
    const url = `/admin/agenda?${nuevos}`;
    cerrar();
    if (fechas.includes(destino)) window.history.replaceState(null, "", url);
    else iniciarCambio(() => router.replace(url, { scroll: false }));
  }

  const titulo = hora
    ? `${tituloDia(dia)}, ${formatearHora(hora.horaInicio)}`
    : agregando
      ? "Agregar una hora"
      : "";
  // `key`: al pasar de una hora a otra, o si la hora cambia mientras está
  // abierta (se reservó, se bloqueó), el panel vuelve a empezar.
  const detalle = hora ? (
    <DetalleHora key={`${hora.slotId}-${hora.estado}-${hora.reserva?.id}`} hora={hora} accion={accion} />
  ) : agregando ? (
    <AgregarHora
      key={`${canchaId}-${dia}`}
      canchaId={canchaId}
      fecha={dia}
      precioSugerido={visibles[0]?.precio ?? horas.find((h) => h.canchaId === canchaId)?.precio}
      accion={accion}
    />
  ) : null;

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold lg:text-[32px]">Agenda</h1>
        {canchas.length > 1 && (
          <div role="group" aria-label="Cancha" className="flex w-full flex-wrap gap-2 lg:w-auto">
            {canchas.map((c) => (
              <button key={c.id} type="button" aria-pressed={c.id === canchaId} onClick={() => irA({ cancha: c.id })} className={claseChip(c.id === canchaId)}>
                {c.nombre}
              </button>
            ))}
          </div>
        )}
      </div>

      <TiraDeDias dias={fechas} dia={dia} hoy={hoy} onElegir={(d) => irA({ dia: d })} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <section aria-label={primeraMayuscula(formatearFechaLarga(dia))} aria-busy={cargandoDia} className={cn("flex flex-col gap-2.5", cargandoDia && "opacity-50")}>
          {visibles.length === 0 ? (
            <p className="rounded-card border border-dashed border-border px-5 py-8 text-center text-[16px] text-neutral-800">
              {dia < hoy ? "Ese día no hubo partidos." : dia === hoy ? "Ya no quedan horas hoy." : "No hay horas este día."}
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {visibles.map((h) => (
                <li key={h.slotId}>
                  <FilaHora hora={h} abierta={h.slotId === abierto} onAbrir={() => abrir(h.slotId)} />
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col items-start lg:flex-row lg:gap-6">
            {dia >= hoy && (
              <button type="button" onClick={() => abrir(AGREGAR)} className={ENLACE}>
                Agregar una hora este día
              </button>
            )}
            <Link href="/admin/reservas" className={ENLACE}>
              Ver todas las reservas en lista
            </Link>
          </div>
        </section>

        {escritorio && (
          <aside aria-label="Hora elegida" className="flex flex-col gap-4 rounded-panel bg-card px-5 py-5">
            {detalle ? (
              <>
                <CabezaPanel key={abierto} titulo={titulo} onCerrar={cerrar} />
                {detalle}
              </>
            ) : (
              <p className="text-[16px] text-neutral-800">Tocá una hora para anotar una reserva, bloquearla o cambiar el precio.</p>
            )}
          </aside>
        )}
      </div>

      {!escritorio && (
        <HojaInferior titulo={titulo} abierta={detalle !== null} onCerrar={cerrar}>
          {detalle}
        </HojaInferior>
      )}
    </div>
  );
}

/** Al cerrar o elegir otra hora, recargar o volver no debe reabrir la primera. */
function quitarHoraDeLaDireccion() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("hora")) return;
  url.searchParams.delete("hora");
  window.history.replaceState(null, "", url);
}

const ENLACE = "inline-flex min-h-11 items-center text-[16px] font-semibold text-terracota-700 underline-offset-4 hover:underline";

function tituloDia(fecha: string): string {
  // "Viernes 25": el mes ya se ve en la tira o en la fecha elegida.
  return primeraMayuscula(formatearFechaLarga(fecha).split(" de ")[0]);
}

/** En escritorio el detalle sale al costado: el foco pasa ahí para quien usa teclado o lector de pantalla. */
function CabezaPanel({ titulo, onCerrar }: { titulo: string; onCerrar: () => void }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <div className="flex items-start justify-between gap-3">
      <h2 ref={ref} tabIndex={-1} className="text-[20px] font-bold leading-tight outline-none">
        {titulo}
      </h2>
      <button type="button" aria-label="Cerrar" onClick={onCerrar} className="-mt-2.5 -mr-2.5 flex size-11 shrink-0 items-center justify-center rounded-full text-neutral-700 hover:bg-muted">
        <X className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}

function TiraDeDias({ dias, dia, hoy, onElegir }: { dias: string[]; dia: string; hoy: string; onElegir: (dia: string) => void }) {
  const tira = useRef<HTMLDivElement>(null);
  // En el teléfono la tira se desliza: el día elegido siempre queda a la vista.
  useEffect(() => {
    const caja = tira.current;
    const chip = caja?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!caja || !chip) return;
    const margen = 20;
    const izquierda = chip.offsetLeft - caja.offsetLeft;
    if (izquierda < caja.scrollLeft + margen) caja.scrollTo({ left: izquierda - margen });
    else if (izquierda + chip.offsetWidth > caja.scrollLeft + caja.clientWidth - margen)
      caja.scrollTo({ left: izquierda + chip.offsetWidth - caja.clientWidth + margen });
  }, [dia]);

  const semana = dias.slice(0, 8);
  const aparte = semana.includes(dia) ? null : dia;
  return (
    <div
      ref={tira}
      role="group"
      aria-label="Día"
      className="-mx-5 flex gap-1.5 overflow-x-auto px-5 py-1 [scrollbar-width:none] lg:mx-0 lg:gap-2 lg:px-0"
    >
      {semana.map((d) => {
        const e = etiquetaDia(d, hoy);
        return (
          <button
            key={d}
            type="button"
            aria-pressed={d === dia}
            aria-label={`${e.dia === "Hoy" || e.dia === "Ayer" ? `${e.dia}, ` : ""}${formatearFechaLarga(d)}`}
            onClick={() => onElegir(d)}
            className={claseDia(d === dia)}
          >
            <span className="text-[14px]">{e.dia}</span>
            <span className="text-[19px] font-bold">{e.num}</span>
          </button>
        );
      })}
      <OtraFecha dia={aparte} hoy={hoy} onElegir={onElegir} />
    </div>
  );
}

function claseDia(activo: boolean): string {
  return cn(
    "flex h-16 w-[54px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-slot lg:w-auto lg:flex-1",
    activo ? "bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-accent"
  );
}

/** El calendario del propio teléfono o navegador, detrás de un chip. */
function OtraFecha({ dia, hoy, onElegir }: { dia: string | null; hoy: string; onElegir: (dia: string) => void }) {
  return (
    <label
      className={cn(
        "relative flex h-16 shrink-0 cursor-pointer flex-col items-center justify-center rounded-slot border px-4 text-center text-[15px] leading-tight has-focus-visible:outline-solid has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring lg:flex-1",
        dia ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"
      )}
    >
      {dia ? (
        <span className="font-bold">{tituloDia(dia)}<br />de {formatearFechaLarga(dia).split(" de ")[1]}</span>
      ) : (
        <span>Otra<br />fecha</span>
      )}
      <input
        type="date"
        aria-label="Elegir otra fecha"
        min={sumarDiasCR(hoy, -365)}
        max={sumarDiasCR(hoy, 365)}
        value={dia ?? ""}
        onClick={(e) => {
          // En escritorio, tocar el texto del campo no abre el calendario.
          try {
            e.currentTarget.showPicker();
          } catch {
            // navegador sin showPicker: queda el campo de siempre
          }
        }}
        onChange={(e) => {
          if (esFechaValida(e.target.value) && enRangoDeAgenda(e.target.value, hoy)) onElegir(e.target.value);
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  );
}

function FilaHora({ hora: h, abierta, onAbrir }: { hora: HoraAgenda; abierta: boolean; onAbrir: () => void }) {
  const porRevisar = h.reserva?.estado === "pendiente_validacion";
  const clase = cn(
    "flex min-h-[68px] w-full items-center gap-3.5 rounded-dia px-[18px] py-2.5 text-left transition-shadow",
    porRevisar
      ? "bg-terracota-200 text-terracota-900"
      : h.reserva
        ? "bg-sage-200 text-sage-900"
        : h.estado === "disponible"
          ? "bg-card text-foreground"
          : "bg-neutral-300 text-neutral-800",
    abierta && "ring-2 ring-brand"
  );
  const contenido = (
    <>
      <HoraFila hora={h.horaInicio} />
      <span className="min-w-0 flex-1 text-[17px] font-semibold break-words">{textoHora(h)}</span>
      <span className="shrink-0 text-[15px]">{ladoHora(h)}</span>
    </>
  );
  if (porRevisar) {
    return (
      <Link href={`/admin/validaciones?reserva=${h.reserva?.id}`} className={clase}>
        {contenido}
      </Link>
    );
  }
  return (
    <button type="button" aria-expanded={abierta} onClick={onAbrir} className={clase}>
      {contenido}
    </button>
  );
}

function textoHora(h: HoraAgenda): string {
  if (h.reserva) return h.reserva.cliente;
  if (h.estado === "disponible") return "Libre";
  if (h.estado === "bloqueado") return "Bloqueado";
  return "Apartado";
}

function ladoHora(h: HoraAgenda): string {
  if (h.reserva?.estado === "pendiente_validacion") return "Revisar pago";
  if (h.reserva?.estado === "creada") return "Falta el pago";
  if (h.reserva?.asistencia === "llego") return "Llegó";
  if (h.reserva?.asistencia === "no_llego") return "No llegó";
  if (h.reserva) return h.empezo ? "¿Llegó?" : "Reservado";
  return h.estado === "disponible" ? formatearColones(h.precio) : "";
}
