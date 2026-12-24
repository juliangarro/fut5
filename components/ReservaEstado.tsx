"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "@/components/shared/Enlace";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { PagarReserva } from "@/components/futbolero/PagarReserva";
import { PagoEnviado } from "@/components/futbolero/PagoEnviado";
import { FotoCancha } from "@/components/shared/FotoCancha";
import { ETIQUETA_ESTADO_RESERVA, TONO_ESTADO_RESERVA } from "@/components/shared/EstadoReservaBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { CobroGrupal, type Aporte } from "@/components/futbolero/CobroGrupal";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { conArticulo, formatearColones, formatearFechaLarga, formatearHoraDeTimestamp, formatearRangoHoras } from "@/lib/formato";
import { hoyCR, yaEmpezoCR } from "@/lib/fecha";
import type { EstadoReserva, ModoCobro } from "@/lib/types/database";

type ReservaVista = {
  id: string;
  estado: EstadoReserva;
  monto: number;
  motivo_rechazo: string | null;
  expira_at: string | null;
  comprobante_subido_at: string | null;
  modo_cobro: ModoCobro;
  token_cobro: string | null;
  cantidad_aportes: number | null;
};

const PASOS_TIMELINE = ["Apartado", "Pago", "Confirmado"] as const;

function pasoActual(estado: EstadoReserva) {
  if (estado === "creada") return 0;
  if (estado === "pendiente_validacion") return 1;
  // Confirmada: los tres pasos quedan hechos (antes el tercero seguía como
  // "pendiente" con su número aunque la reserva ya estaba confirmada).
  if (estado === "confirmada") return PASOS_TIMELINE.length;
  return -1; // rechazada/expirada/cancelada: la línea de tiempo no aplica
}

// Copy honesto por estado (Fase 8): nunca prometer un tiempo de respuesta
// que no controlamos ("en menos de 30 min"), sí mostrar el vencimiento real.
function queSigue(reserva: ReservaVista, yaSeJugo: boolean, hayPagosDeAmigos: boolean): string {
  switch (reserva.estado) {
    case "creada":
      // Solo cobro grupal: el pago individual tiene su propia pantalla (PagarReserva).
      return "Mandales el link a tus amigos para que cada uno pague su parte.";
    case "pendiente_validacion":
      // Decisión de Julián (20 dic): el comprobante no vence; el horario
      // queda apartado hasta que la cancha confirme o rechace.
      return "La cancha revisa el pago. La hora sigue apartada para vos.";
    case "confirmada":
      return yaSeJugo ? "Partido jugado." : "Te esperamos en la cancha.";
    case "rechazada":
      return reserva.motivo_rechazo ? `Motivo: ${reserva.motivo_rechazo}` : "El comprobante fue rechazado.";
    case "expirada":
      if (hayPagosDeAmigos) return "Llegó la hora del partido sin que se completara el monto entre todos.";
      return reserva.comprobante_subido_at
        ? "Esta reserva venció porque no se confirmó el pago a tiempo. La hora quedó libre."
        : "Se acabó el tiempo para pagar y la hora quedó libre. ¿Ya habías pagado? Apartala de nuevo y enviá la misma captura.";
    case "cancelada":
      return "Cancelaste esta reserva.";
  }
}

export function ReservaEstado({
  reservaInicial,
  comprobanteUrl,
  cancha,
  slot,
  onCancelar,
  aportesIniciales,
  origenSitio,
  cobroGrupalHabilitado,
}: {
  reservaInicial: ReservaVista;
  comprobanteUrl: string | null;
  cancha: { id?: string; nombre: string; numero_sinpe: string; foto: string | null };
  slot: { fecha: string; hora_inicio: string; hora_fin: string };
  onCancelar: (reservaId: string) => Promise<void>;
  aportesIniciales: Aporte[];
  origenSitio: string;
  cobroGrupalHabilitado: boolean;
}) {
  const router = useRouter();
  const [reserva, setReserva] = useState(reservaInicial);
  // Tras un router.refresh() (por ejemplo al generar el link de cobro grupal)
  // llegan props nuevas: hay que tomarlas, porque Realtime no siempre avisa
  // y la pantalla se quedaba en el formulario hasta recargar.
  const [aportes, setAportes] = useState(aportesIniciales);
  const firmaInicial = JSON.stringify([reservaInicial, aportesIniciales]);
  const [firmaPrevia, setFirmaPrevia] = useState(firmaInicial);
  if (firmaInicial !== firmaPrevia) {
    setFirmaPrevia(firmaInicial);
    setReserva(reservaInicial);
    setAportes(aportesIniciales);
  }
  const [pending, startTransition] = useTransition();
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [recienEnviado, setRecienEnviado] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let canal: ReturnType<typeof supabase.channel> | null = null;
    let cancelado = false;

    // El cliente de `@supabase/ssr` guarda la sesión en cookies y la hidrata
    // de forma asíncrona — si se llama a `.subscribe()` antes de que eso
    // termine, el join de Realtime sale sin el access_token del usuario, y
    // Realtime evalúa las RLS policies como anónimo. Como
    // reservas_select_propia_o_admin exige auth.uid(), la suscripción queda
    // "conectada" pero nunca entrega los postgres_changes de esta fila (sin
    // error visible). Esperar la sesión antes de suscribirse lo evita.
    supabase.auth.getSession().then(() => {
      if (cancelado) return;
      canal = supabase
        .channel(`reserva-${reserva.id}`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "reservas", filter: `id=eq.${reserva.id}` },
          (payload) => {
            const nueva = payload.new as ReservaVista;
            if (nueva.estado !== reserva.estado) {
              // Mandar la captura ya lo dice en pantalla ("Listo, ya enviaste el pago").
              if (nueva.estado !== "pendiente_validacion") toast.info(`Tu reserva pasó a: ${ETIQUETA_ESTADO_RESERVA[nueva.estado]}`);
              // La URL firmada del comprobante (si cambia) solo se puede
              // refrescar releyendo el Server Component.
              router.refresh();
            }
            setReserva(nueva);
          }
        )
        .subscribe();
    });

    return () => {
      cancelado = true;
      if (canal) supabase.removeChannel(canal);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function confirmarCancelacion() {
    try {
      await onCancelar(reserva.id);
      setDialogoAbierto(false);
    } catch (err) {
      // La Server Action tira si el estado cambió mientras el diálogo estaba
      // abierto (ej. ya se resolvió por otro lado) — sin este catch quedaba
      // como promesa sin manejar y no se avisaba nada.
      toast.error(err instanceof Error ? err.message : "No se pudo cancelar la reserva.");
      setDialogoAbierto(false);
      router.refresh();
    }
  }

  // Con pagos de por medio la base no deja cancelar ni vence la hora (migración 31).
  const hayPagosDeAmigos = aportes.some((a) => a.estado === "comprobante_subido" || a.estado === "confirmado");
  const cobroGrupal = cobroGrupalHabilitado && (
    <CobroGrupal
      reservaId={reserva.id}
      montoTotal={reserva.monto}
      modoCobro={reserva.modo_cobro}
      tokenCobro={reserva.token_cobro}
      cantidadAportes={reserva.cantidad_aportes}
      aportes={aportes}
      onAportes={setAportes}
      hayPagos={hayPagosDeAmigos}
      expiraAt={reserva.expira_at}
      origenSitio={origenSitio}
    />
  );
  const dialogo = (
    <ConfirmDialog
      open={dialogoAbierto}
      onOpenChange={setDialogoAbierto}
      titulo="¿Cancelar esta reserva?"
      descripcion="La hora queda libre para otra persona. Si ya pagaste, no canceles: enviá la captura."
      textoConfirmar="Sí, cancelar"
      textoCancelar="No, volver"
      cargando={pending}
      onConfirmar={() => startTransition(confirmarCancelacion)}
    />
  );

  if (recienEnviado && (reserva.estado === "creada" || reserva.estado === "pendiente_validacion")) {
    return <PagoEnviado cancha={cancha} slot={slot} />;
  }
  if (reserva.estado === "creada" && reserva.modo_cobro === "individual") {
    return (
      <>
        <PagarReserva
          reservaId={reserva.id}
          cancha={cancha}
          slot={slot}
          monto={reserva.monto}
          expiraAt={reserva.expira_at}
          onEnviado={() => {
            setRecienEnviado(true);
            window.scrollTo(0, 0);
            router.refresh();
          }}
          onCancelar={() => setDialogoAbierto(true)}
        >
          {cobroGrupal}
        </PagarReserva>
        {dialogo}
      </>
    );
  }

  const paso = pasoActual(reserva.estado);
  const tono = TONO_ESTADO_RESERVA[reserva.estado];
  const Icono = tono.icono;

  return (
    <div className="flex flex-col gap-3.5 pb-10">
      {/* En el teléfono la cabecera va de borde a borde; en pantallas anchas es una
          tarjeta con los mismos márgenes que las de abajo. */}
      <header
        className={cn(
          "flex flex-col gap-4 rounded-b-header px-[22px] pt-[52px] pb-5 md:mx-[22px] md:mt-6 md:rounded-header md:pt-5",
          tono.cabeceraFondo
        )}
      >
        <Link
          // A la pestaña donde quedó esta reserva: una cancelada ya no está en Activas.
          href={pasoActual(reserva.estado) < 0 || (reserva.estado === "confirmada" && slot.fecha < hoyCR()) ? "/futbolero/reservas?ver=historial" : "/futbolero/reservas"}
          className="flex h-11 w-fit items-center gap-1 rounded-full pl-1 pr-3 text-[15px] font-semibold"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
          Mis reservas
        </Link>

        <div className="flex items-center gap-4">
          <div className={cn("flex size-[52px] shrink-0 items-center justify-center rounded-full", tono.cabeceraCirculo)}>
            <Icono className="size-[26px] text-background" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className={cn("text-[22px] font-bold", tono.cabeceraTexto)}>{ETIQUETA_ESTADO_RESERVA[reserva.estado]}</h1>
            <p className={cn("text-[15px]", tono.cabeceraTexto)}>{queSigue(reserva, yaEmpezoCR(slot.fecha, slot.hora_fin), hayPagosDeAmigos)}</p>
          </div>
        </div>

        {["rechazada", "expirada", "cancelada"].includes(reserva.estado) && cancha.id && (
          <Link href={`/futbolero/canchas/${cancha.id}?dia=${slot.fecha}`} className={cn(buttonVariants(), "w-full")}>
            Elegir otra hora
          </Link>
        )}

        {paso >= 0 && (
          <ol className="mt-1 flex items-start gap-1.5 px-5">
            {PASOS_TIMELINE.map((etiqueta, i) => {
              const completado = i < paso;
              const esActual = i === paso;
              return (
                <li
                  key={etiqueta}
                  // El último paso no tiene línea después: sin flex-none dejaba
                  // un hueco a la derecha y la barra no llegaba al borde.
                  className={cn("flex items-start gap-1.5", i < PASOS_TIMELINE.length - 1 ? "flex-1" : "flex-none")}
                >
                  <div className="flex flex-col items-center gap-1.5" style={{ width: 24 }}>
                    <div
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                        completado
                          ? "bg-primary text-primary-foreground"
                          : reserva.estado === "creada"
                            ? "bg-neutral-400 text-neutral-900"
                            : "bg-terracota-300 text-terracota-900"
                      )}
                    >
                      {completado ? (
                        <>
                          <Check className="size-3.5" aria-hidden="true" />
                          <span className="sr-only">completado</span>
                        </>
                      ) : (
                        i + 1
                      )}
                    </div>
                    <span
                      className={cn("text-[13px] whitespace-nowrap", esActual && "font-bold", tono.cabeceraTexto)}
                      aria-current={esActual ? "step" : undefined}
                    >
                      {etiqueta}
                    </span>
                  </div>
                  {i < PASOS_TIMELINE.length - 1 && (
                    <div
                      className={cn(
                        // A la altura del centro del círculo (24 px), no del bloque círculo + texto.
                        "mt-[10.5px] h-[3px] flex-1 rounded-full",
                        completado
                          ? "bg-brand"
                          : reserva.estado === "creada"
                            ? "bg-neutral-400"
                            : "bg-terracota-300"
                      )}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </header>

      <div className="flex flex-col gap-3.5 px-[22px] pt-[18px]">
        <Card className="flex-row items-center gap-3 px-4 py-3.5">
          <FotoCancha url={cancha.foto} alt={cancha.nombre} className="size-16 shrink-0 rounded-slot" />
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[17px] font-bold wrap-anywhere">{cancha.nombre}</h2>
            <p className="text-[15px] text-muted-foreground">{formatearFechaLarga(slot.fecha)}</p>
            <p className="text-[15px] text-muted-foreground">
              {formatearRangoHoras(slot.hora_inicio, slot.hora_fin)} · {formatearColones(reserva.monto)}
            </p>
          </div>
        </Card>

        {comprobanteUrl && (
          <Card className="flex-row items-center gap-3.5 px-4 py-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={comprobanteUrl}
              alt="Tu comprobante de pago"
              className="h-[70px] w-14 shrink-0 rounded-[16px] object-cover"
            />
            <div className="flex flex-col gap-0.5">
              <p className="kicker">Tu comprobante</p>
              <p className="text-[15px]">
                {reserva.comprobante_subido_at
                  ? `Enviado a ${conArticulo(formatearHoraDeTimestamp(reserva.comprobante_subido_at))}`
                  : "Enviado"}
              </p>
            </div>
          </Card>
        )}

        {reserva.estado === "creada" && cobroGrupal}

        {reserva.estado === "creada" && !hayPagosDeAmigos && (
          <Button
            type="button"
            variant="outline"
            className="h-[52px] w-full"
            disabled={pending}
            onClick={() => setDialogoAbierto(true)}
          >
            Cancelar reserva
          </Button>
        )}
      </div>

      {dialogo}
    </div>
  );
}
