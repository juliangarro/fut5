"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

// Botón para acciones que no se deshacen solas (quitar a alguien de un
// equipo, borrar un horario semanal, quitar un amigo). Abre ConfirmDialog
// antes de ejecutar: la regla del plan de UI (7.4) es no hacerlas en un
// solo toque. En staging se encontró que estas tres sí lo hacían.
export function BotonConConfirmacion({
  children,
  titulo,
  descripcion,
  textoConfirmar,
  textoCancelar,
  onConfirmar,
  cargando,
  ...boton
}: {
  children: ReactNode;
  titulo: string;
  descripcion?: string;
  textoConfirmar: string;
  textoCancelar?: string;
  onConfirmar: () => void;
  cargando?: boolean;
} & Omit<React.ComponentProps<typeof Button>, "onClick" | "children">) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Button {...boton} disabled={cargando || boton.disabled} onClick={() => setAbierto(true)}>
        {children}
      </Button>
      <ConfirmDialog
        open={abierto}
        onOpenChange={setAbierto}
        titulo={titulo}
        descripcion={descripcion}
        textoConfirmar={textoConfirmar}
        textoCancelar={textoCancelar}
        cargando={cargando}
        onConfirmar={() => {
          setAbierto(false);
          onConfirmar();
        }}
      />
    </>
  );
}
