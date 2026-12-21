"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { aceptarSolicitud, borrarAmistad, enviarSolicitud } from "@/app/futbolero/amigos/actions";
import { Button } from "@/components/ui/button";
import { BotonConConfirmacion } from "@/components/shared/BotonConConfirmacion";

type Props =
  | { accion: "enviar"; jugadorId: string }
  | { accion: "aceptar" | "rechazar" | "cancelar" | "quitar"; amistadId: string };

const TEXTO = { enviar: "Agregar", aceptar: "Aceptar", rechazar: "Rechazar", cancelar: "Cancelar solicitud", quitar: "Quitar amigo" };

export function BotonAmistad(props: Props) {
  const [pending, startTransition] = useTransition();
  const ejecutar = () =>
    startTransition(async () => {
      try {
        if (props.accion === "enviar") await enviarSolicitud(props.jugadorId);
        else if (props.accion === "aceptar") await aceptarSolicitud(props.amistadId);
        else await borrarAmistad(props.amistadId);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "No se pudo completar.");
      }
    });
  const principal = props.accion === "enviar" || props.accion === "aceptar";
  if (props.accion === "quitar") {
    return (
      <BotonConConfirmacion
        size="sm"
        variant="outline"
        cargando={pending}
        titulo="¿Quitar de tus amigos?"
        descripcion="Para volver a ser amigos hay que mandar otra solicitud."
        textoConfirmar="Quitar"
        onConfirmar={ejecutar}
      >
        {TEXTO.quitar}
      </BotonConConfirmacion>
    );
  }
  return (
    <Button size="sm" variant={principal ? "default" : "outline"} onClick={ejecutar} disabled={pending}>
      {TEXTO[props.accion]}
    </Button>
  );
}
