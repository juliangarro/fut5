import { Check, Hourglass, Info, TriangleAlert } from "lucide-react";
import Link from "@/components/shared/Enlace";
import { Marca } from "@/components/shared/Marca";
import { buttonVariants } from "@/components/ui/button";
import { formatearFechaLarga, formatearRangoHoras, primeraMayuscula } from "@/lib/formato";
import { cn } from "@/lib/utils";

type Situacion = {
  /** Estado de la reserva. */
  reserva: string;
  /** Estado del aporte de quien mira; null si no pagó desde este teléfono. */
  aporte: string | null;
  jugado: boolean;
  motivoRechazo?: string | null;
};

type Mensaje = { tono: "listo" | "espera" | "info" | "atencion"; titulo: string; texto: string };

/** Qué decirle al amigo que ya pagó, o a quien abre el link cuando ya no hay nada que pagar. */
export function mensajeCierre({ reserva, aporte, jugado, motivoRechazo }: Situacion): Mensaje {
  const rechazo = `La cancha rechazó tu comprobante${motivoRechazo ? `: “${motivoRechazo}”` : ""}.`;
  const mandoPago = aporte === "comprobante_subido" || aporte === "confirmado";

  if (reserva === "creada") {
    return aporte === "confirmado"
      ? { tono: "listo", titulo: "Tu parte ya está pagada", texto: "La cancha confirmó tu pago. No tenés que hacer nada más." }
      : {
          tono: "listo",
          titulo: "Listo, ya enviaste tu parte",
          texto: "La cancha revisa tu pago. No tenés que hacer nada más. Para ver cómo va, abrí este mismo link.",
        };
  }
  if (reserva === "confirmada") {
    if (aporte === "rechazado") return { tono: "atencion", titulo: "El partido está confirmado", texto: `${rechazo} Hablalo con quien organiza.` };
    if (jugado) return { tono: "info", titulo: "Este partido ya se jugó", texto: "No hace falta pagar nada por acá." };
    if (aporte === "comprobante_subido") {
      return { tono: "espera", titulo: "El partido está confirmado", texto: "La cancha todavía revisa tu pago. No tenés que hacer nada más." };
    }
    return {
      tono: "listo",
      titulo: "El partido está confirmado",
      texto: aporte === "confirmado" ? "Tu parte ya está pagada. ¡Nos vemos en la cancha!" : "La reserva ya está pagada, así que no hace falta pagar por acá.",
    };
  }
  if (reserva === "pendiente_validacion") {
    return { tono: "espera", titulo: "El pago está en revisión", texto: "Quien organiza ya mandó el pago completo, así que no hace falta pagar por acá." };
  }
  // Cancelada, vencida o rechazada. Qué pasa con la plata ya enviada es una
  // decisión abierta: acá no se promete ninguna devolución.
  return {
    tono: "atencion",
    titulo: reserva === "cancelada" ? "Este partido se canceló" : "Esta reserva ya no está activa",
    texto: mandoPago ? "Ya habías enviado tu parte: hablalo con quien organiza." : "No hace falta pagar.",
  };
}

const TONO = {
  listo: { icono: Check, circulo: "bg-sage-700" },
  espera: { icono: Hourglass, circulo: "bg-terracota-700" },
  info: { icono: Info, circulo: "bg-neutral-700" },
  atencion: { icono: TriangleAlert, circulo: "bg-terracota-700" },
} as const;

/** El final del link de pago: qué pasó, los datos del partido y una salida. */
export function CierreAporte({
  situacion,
  canchaNombre,
  slot,
  organizadorNombre,
  confirmados,
  cantidad,
  conSesion,
  onPagarOtra,
}: {
  situacion: Situacion;
  canchaNombre: string;
  slot: { fecha: string; horaInicio: string; horaFin: string };
  organizadorNombre: string;
  confirmados: number;
  cantidad: number;
  conSesion: boolean;
  /** Solo si todavía falta plata por juntar. */
  onPagarOtra?: () => void;
}) {
  const { tono, titulo, texto } = mensajeCierre(situacion);
  const { icono: Icono, circulo } = TONO[tono];

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-5 px-[22px] pt-8 pb-10">
      <Marca tamaño="sm" />
      <span className={cn("mt-3 flex size-[60px] items-center justify-center rounded-full", circulo)}>
        <Icono className="size-7 text-background" aria-hidden="true" />
      </span>
      <div role="status" className="flex flex-col gap-1.5">
        <h1 className="text-[27px] font-bold leading-tight">{titulo}</h1>
        <p className="text-[16px] text-neutral-800 wrap-anywhere">{texto}</p>
      </div>
      <div className="flex flex-col gap-0.5 rounded-card bg-card px-4 py-3.5">
        <p className="text-[17px] font-bold wrap-anywhere">{canchaNombre}</p>
        <p className="text-[15px] text-neutral-800">{primeraMayuscula(formatearFechaLarga(slot.fecha))}</p>
        <p className="text-[15px] text-neutral-800">{formatearRangoHoras(slot.horaInicio, slot.horaFin)}</p>
        <p className="text-[15px] text-neutral-800 wrap-anywhere">Organiza {organizadorNombre}</p>
        {situacion.reserva === "creada" && confirmados > 0 && (
          <p className="mt-1.5 text-[15px] font-semibold">
            Pagos confirmados: {confirmados} de {cantidad}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <Link href="/" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          {conSesion ? "Ir a Dale Cancha" : "Conocer Dale Cancha"}
        </Link>
        {onPagarOtra && (
          <button type="button" onClick={onPagarOtra} className="min-h-11 text-[15px] font-semibold text-terracota-700">
            Pagar la parte de otra persona
          </button>
        )}
      </div>
    </div>
  );
}
