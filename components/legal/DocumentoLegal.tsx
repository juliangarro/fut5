import { ES_BORRADOR, VERSION_LEGAL } from "@/lib/legal";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { Aviso } from "@/components/shared/Aviso";

export function DocumentoLegal({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-[22px] pt-[26px] pb-12 text-[16px] leading-relaxed">
      <BotonVolver href="/register" aria-label="Volver" />
      <h1 className="text-[28px] font-bold tracking-[-0.02em]">{titulo}</h1>
      <p className="text-[14px] text-neutral-700">Versión {VERSION_LEGAL}</p>
      {ES_BORRADOR && (
        <Aviso tono="atencion">
          Borrador pendiente de revisión legal (Ley 8968). El texto definitivo puede cambiar; si cambia, te vamos a
          pedir que lo aceptes de nuevo.
        </Aviso>
      )}
      <div className="flex flex-col gap-4 [&_h2]:mt-2 [&_h2]:text-[19px] [&_h2]:font-bold [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </article>
  );
}
