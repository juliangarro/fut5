"use client";

import { conArticulo } from "@/lib/formato";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ComprobanteUploader } from "@/components/shared/ComprobanteUploader";
import { Aviso } from "@/components/shared/Aviso";

export function SubirComprobante({ reservaId, venceA }: { reservaId: string; venceA: string | null }) {
  const router = useRouter();
  // Con el comprobante enviado el horario ya no se libera solo (decisión 20
  // dic, opción B): el aviso de vencimiento se va apenas sale el envío, y no
  // queda al lado de "Comprobante enviado" mientras carga la reserva.
  const [enviado, setEnviado] = useState(false);
  return (
    <>
      {venceA && !enviado && (
        <Aviso tono="atencion">Adjuntá el comprobante antes de {conArticulo(venceA)}, o el horario se libera.</Aviso>
      )}
      <ComprobanteUploader
        reservaId={reservaId}
        onExito={() => {
          setEnviado(true);
          router.push(`/futbolero/reservas/${reservaId}`, { transitionTypes: ["nav-adelante"] });
        }}
      />
    </>
  );
}
