import Link from "@/components/shared/Enlace";
import { Bell, ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { formatearFechaLarga, formatearHoraDeTimestamp, horasDeAvisoEn12h } from "@/lib/formato";

export type AvisoVista = { id: string; titulo: string; cuerpo: string; url: string | null; created_at: string; leida_at: string | null; nota?: string };

export function BandejaAvisos({ avisos }: { avisos: AvisoVista[] }) {
  if (avisos.length === 0) {
    return <EmptyState icono={Bell} titulo="No tenés avisos" descripcion="Acá te contamos cuando cambie algo de tus reservas." />;
  }
  return (
    <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-card bg-card">
      {avisos.map((a) => {
        const contenido = (
          <div className="flex flex-col gap-0.5 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className={a.leida_at ? "font-semibold" : "font-bold"}>
                {!a.leida_at && <span className="mr-2 inline-block size-2 rounded-full bg-brand" aria-label="Nuevo" />}
                {a.titulo}
              </span>
              <span className="shrink-0 text-[13px] text-neutral-600">{formatearHoraDeTimestamp(a.created_at)}</span>
            </div>
            <p className="text-[15px] text-neutral-800">{horasDeAvisoEn12h(a.cuerpo)}</p>
            <p className="text-[13px] text-neutral-600">{formatearFechaLarga(a.created_at)}</p>
            {a.nota && <p className={a.url ? "text-[15px] font-semibold text-terracota-700" : "text-[15px] text-neutral-700"}>{a.nota}</p>}
          </div>
        );
        return <li key={a.id}>{a.url ? (
          <Link href={a.url} className="flex items-center pr-3 hover:bg-accent">
            <div className="min-w-0 flex-1">{contenido}</div>
            <ChevronRight className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
          </Link>
        ) : contenido}</li>;
      })}
    </ul>
  );
}
