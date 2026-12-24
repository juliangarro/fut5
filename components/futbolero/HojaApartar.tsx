"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { unstable_isUnrecognizedActionError, unstable_rethrow, useRouter } from "next/navigation";
import { apartarHora } from "@/app/futbolero/canchas/actions";
import { Aviso } from "@/components/shared/Aviso";
import Link from "@/components/shared/Enlace";
import { FotoCancha } from "@/components/shared/FotoCancha";
import { HojaInferior } from "@/components/shared/HojaInferior";
import { Button, buttonVariants } from "@/components/ui/button";
import type { HoraLibre } from "@/lib/buscar";
import { yaEmpezoCR } from "@/lib/fecha";
import { formatearColones, formatearFechaLarga, formatearRangoHoras, primeraMayuscula } from "@/lib/formato";

export type HoraElegida = { hora: HoraLibre; cancha: { nombre: string; fotoUrl: string | null } };

// La base retiene 30 minutos o hasta el inicio del partido, lo que pase primero.
function empiezaEn30Min(hora: HoraLibre): boolean {
  return yaEmpezoCR(hora.fecha, hora.hora_inicio, new Date(Date.now() + 30 * 60_000));
}

async function haySesionCerrada(): Promise<boolean> {
  const r = await fetch(window.location.pathname, { method: "HEAD", redirect: "manual" }).catch(() => null);
  return r?.type === "opaqueredirect";
}

/** Confirma la hora antes de retenerla: qué se aparta, cuánto cuesta y por cuánto tiempo. */
export function HojaApartar({ elegida, onCerrar }: { elegida: HoraElegida | null; onCerrar: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Al llegar a la pantalla de pago se vacía el caché del cliente, para que la
  // hora no siga libre al volver a Buscar o a la cancha.
  const apartada = useRef(false);
  useEffect(
    () => () => {
      if (apartada.current) router.refresh();
    },
    [router]
  );
  // El error es de una hora puntual: al abrir otra, ya no se muestra.
  const [fallo, setFallo] = useState<{ horaId: string; texto: string; reintentar: boolean; tope?: boolean } | null>(null);
  const error = fallo && fallo.horaId === elegida?.hora.id ? fallo : null;

  function cerrar() {
    // Con el envío en curso la hora ya se está apartando: cerrar la dejaría apartada sin decirlo.
    if (pending) return;
    setFallo(null);
    onCerrar();
  }

  function apartar(hora: HoraLibre) {
    setFallo(null);
    startTransition(async () => {
      try {
        const r = await apartarHora(hora.id);
        if ("error" in r) {
          startTransition(() => {
            setFallo({ horaId: hora.id, texto: r.error, reintentar: false, tope: r.tope });
            router.refresh(); // la hora perdida sale de la lista
          });
          return;
        }
        apartada.current = true;
        startTransition(() => router.push(`/futbolero/reservas/${r.reservaId}`));
      } catch (e) {
        unstable_rethrow(e); // la redirección a entrar
        // Pestaña abierta desde antes de un despliegue: solo recargar la arregla.
        if (unstable_isUnrecognizedActionError(e)) return window.location.reload();
        // Sin sesión (la cerró en otra pestaña) el servidor manda a entrar, y eso
        // llega acá como un fallo de red cualquiera.
        if (await haySesionCerrada()) return window.location.reload();
        startTransition(() => setFallo({ horaId: hora.id, texto: "No se pudo apartar. Revisá tu conexión e intentá de nuevo.", reintentar: true }));
      }
    });
  }

  return (
    <HojaInferior titulo="¿Apartamos esta hora?" abierta={elegida !== null} onCerrar={cerrar}>
      {elegida && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3.5 rounded-card bg-card px-4 py-3.5">
            <FotoCancha url={elegida.cancha.fotoUrl} alt="" className="size-16 shrink-0 rounded-slot" />
            <div className="min-w-0">
              <p className="text-[17px] font-bold wrap-anywhere">{elegida.cancha.nombre}</p>
              <p className="text-[15px] text-neutral-800">{primeraMayuscula(formatearFechaLarga(elegida.hora.fecha))}</p>
              <p className="text-[15px] text-neutral-800">{formatearRangoHoras(elegida.hora.hora_inicio, elegida.hora.hora_fin)}</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[16px]">Total</span>
            <span className="text-[24px] font-bold">{formatearColones(elegida.hora.precio)}</span>
          </div>
          {error ? (
            <Aviso tono="error">{error.texto}</Aviso>
          ) : (
            <p className="text-[15px] text-neutral-800">
              Te la guardamos {empiezaEn30Min(elegida.hora) ? "hasta que empiece el partido" : "30 minutos"} para que
              pagués por SINPE Móvil. Si no pagás, se libera sola.
            </p>
          )}
          {error?.tope ? (
            <Link href="/futbolero/reservas" className={buttonVariants({ size: "lg", className: "w-full" })}>
              Ver mis reservas
            </Link>
          ) : error && !error.reintentar ? (
            <Button size="lg" variant="outline" className="w-full" onClick={cerrar}>
              Ver otras horas
            </Button>
          ) : (
            <Button size="lg" className="w-full" disabled={pending} aria-busy={pending} onClick={() => apartar(elegida.hora)}>
              {pending ? "Apartando…" : "Apartar y pagar"}
            </Button>
          )}
        </div>
      )}
    </HojaInferior>
  );
}
