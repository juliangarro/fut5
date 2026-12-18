"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { unirse } from "@/app/futbolero/equipos/actions";
import { Button } from "@/components/ui/button";

export function BotonUnirse({ token }: { token: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="lg"
      className="w-full"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            await unirse(token);
          } catch (e) {
            // redirect() también llega acá como excepción: solo avisar si es un error real
            if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e;
            toast.error("El enlace no es válido o venció.");
          }
        })
      }
    >
      {pending ? "Uniéndote…" : "Unirme al equipo"}
    </Button>
  );
}
