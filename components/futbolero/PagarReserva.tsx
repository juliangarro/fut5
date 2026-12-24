"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Clock } from "lucide-react";
import Link from "@/components/shared/Enlace";
import { BotonCopiar } from "@/components/shared/BotonCopiar";
import { ComprobanteUploader } from "@/components/shared/ComprobanteUploader";
import { FotoCancha } from "@/components/shared/FotoCancha";
import { hoyCR } from "@/lib/fecha";
import {
  conArticulo,
  conPunto,
  formatearColones,
  formatearDiaCorto,
  formatearFechaLarga,
  formatearHoraDeTimestamp,
  formatearRangoHoras,
  primeraMayuscula,
} from "@/lib/formato";
import { formatearTelefono } from "@/lib/telefono";

/**
 * La única pantalla de pago: número, monto y captura, en el orden en que se
 * usan. La hora ya está apartada cuando se llega acá.
 */
export function PagarReserva({
  reservaId,
  cancha,
  slot,
  monto,
  expiraAt,
  onEnviado,
  onCancelar,
  children,
}: {
  reservaId: string;
  cancha: { nombre: string; numero_sinpe: string; foto: string | null };
  slot: { fecha: string; hora_inicio: string; hora_fin: string };
  monto: number;
  expiraAt: string | null;
  onEnviado: () => void;
  onCancelar: () => void;
  /** Dividir el pago entre amigos. */
  children?: React.ReactNode;
}) {
  useAlVencer(expiraAt);
  return (
    <div className="flex flex-col gap-3.5 px-[22px] pt-[52px] pb-10 md:grid md:grid-cols-[minmax(0,1fr)_320px] md:items-start md:gap-x-6 md:pt-6">
      <div className="flex items-center justify-between gap-3 md:col-span-2">
        <Link href="/futbolero/reservas" className="-ml-1 flex h-11 items-center gap-1 rounded-full pr-3 text-[15px] font-semibold">
          <ChevronLeft className="size-5" aria-hidden="true" />
          Mis reservas
        </Link>
        <button type="button" onClick={onCancelar} className="min-h-11 text-[15px] font-semibold text-terracota-700">
          Cancelar reserva
        </button>
      </div>
      <div className="flex flex-col gap-1 md:col-span-2">
        <h1 className="text-[25px] font-bold">Pagá por SINPE Móvil</h1>
        <p className="text-[15px] text-neutral-800 wrap-anywhere md:hidden">
          {cancha.nombre}, {formatearDiaCorto(slot.fecha, hoyCR())},{" "}
          <span className="whitespace-nowrap">{formatearRangoHoras(slot.hora_inicio, slot.hora_fin)}</span>
        </p>
      </div>
      <div className="flex flex-col gap-3.5">
        {expiraAt && (
          <p className="flex items-center gap-2.5 rounded-slot bg-sage-200 px-4 py-3 text-[15px] text-sage-900">
            <Clock className="size-[18px] shrink-0" aria-hidden="true" />
            <span>
              La hora es tuya hasta <strong>{conPunto(conArticulo(formatearHoraDeTimestamp(expiraAt)))}</strong>
            </span>
          </p>
        )}
        <ol className="flex flex-col gap-3.5">
          <Paso n={1} titulo="SINPE a este número" valor={formatearTelefono(cancha.numero_sinpe)}>
            <BotonCopiar texto={cancha.numero_sinpe} que="el número" />
          </Paso>
          <Paso n={2} titulo="Con este monto" valor={formatearColones(monto)}>
            <BotonCopiar texto={String(monto)} que="el monto" />
          </Paso>
          <li className="flex flex-col gap-3.5 rounded-card bg-card px-4 py-4">
            <div className="flex items-center gap-3">
              <Numero n={3} />
              <span className="text-[16px] font-bold">Subí la captura del pago</span>
            </div>
            <ComprobanteUploader reservaId={reservaId} onExito={onEnviado} />
          </li>
        </ol>
      </div>
      <div className="flex flex-col gap-3.5">
        {/* En el teléfono el renglón de arriba ya dice qué se está pagando. */}
        <div className="hidden overflow-hidden rounded-card bg-card md:block">
          <FotoCancha url={cancha.foto} alt="" className="h-36 w-full rounded-none" />
          <div className="px-4 py-3.5">
            <p className="text-[17px] font-bold wrap-anywhere">{cancha.nombre}</p>
            <p className="text-[15px] text-neutral-800">{primeraMayuscula(formatearFechaLarga(slot.fecha))}</p>
            <p className="text-[15px] text-neutral-800">{formatearRangoHoras(slot.hora_inicio, slot.hora_fin)}</p>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

function Numero({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-[14px] font-bold text-primary-foreground">
      {n}
    </span>
  );
}

function Paso({ n, titulo, valor, children }: { n: number; titulo: string; valor: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-card bg-card px-4 py-3.5">
      <Numero n={n} />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] text-neutral-800">{titulo}</p>
        <p className="text-[22px] font-bold leading-tight whitespace-nowrap max-[359px]:text-[18px]">{valor}</p>
      </div>
      {children}
    </li>
  );
}

/**
 * Al vencer el plazo la pantalla se actualiza sola: nadie debería pagar una
 * hora que ya se liberó. Quien está en la app del banco vuelve con el reloj
 * detenido, por eso también se revisa al volver a esta pestaña.
 */
function useAlVencer(expiraAt: string | null) {
  const router = useRouter();
  useEffect(() => {
    if (!expiraAt) return;
    const fin = Date.parse(expiraAt);
    const revisar = () => {
      if (Date.now() > fin) router.refresh();
    };
    // Un segundo de margen: la base vence lo que ya pasó, no lo que vence justo ahora.
    const reloj = setTimeout(revisar, Math.max(0, fin - Date.now()) + 1000);
    const alVolver = () => document.visibilityState === "visible" && revisar();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearTimeout(reloj);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [expiraAt, router]);
}
