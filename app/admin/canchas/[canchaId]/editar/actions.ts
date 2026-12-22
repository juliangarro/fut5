"use server";

import { redirect, RedirectType } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { leerLocalidad } from "@/lib/localidad";
import { AMENIDADES_DISPONIBLES, type AmenidadKey } from "@/lib/amenidades";
import { ERROR_SINPE, normalizarSinpe } from "@/lib/telefono";
import type { Database } from "@/lib/types/database";
import type { SeccionCancha } from "@/lib/admin/seccionesCancha";

type Cambios = Database["public"]["Tables"]["canchas"]["Update"];

/** Guarda solo la parte de la cancha que se estaba editando. */
export async function guardarSeccion(
  canchaId: string,
  seccion: SeccionCancha,
  _prev: { error: string } | undefined,
  formData: FormData
): Promise<{ error: string }> {
  const r = leerCambios(seccion, formData);
  if ("error" in r) return r;

  const supabase = await createClient();
  // .select(): una cancha ajena la frena RLS sin dar error, solo no cambia nada.
  const { data, error } = await supabase.from("canchas").update(r.cambios).eq("id", canchaId).select("id");
  if (error || !data?.length) return { error: "No se pudieron guardar los cambios." };

  revalidatePath(`/admin/canchas/${canchaId}`);
  revalidatePath("/admin/canchas");
  revalidatePath(`/futbolero/canchas/${canchaId}`);
  redirect(`/admin/canchas/${canchaId}?guardado=1`, RedirectType.replace);
}

function leerCambios(seccion: SeccionCancha, formData: FormData): { cambios: Cambios } | { error: string } {
  const texto = (campo: string) => String(formData.get(campo) ?? "").trim();
  switch (seccion) {
    case "sinpe": {
      const sinpe = normalizarSinpe(texto("numero_sinpe"));
      return sinpe ? { cambios: { numero_sinpe: sinpe } } : { error: ERROR_SINPE };
    }
    case "nombre": {
      const nombre = texto("nombre");
      if (!nombre) return { error: "Escribí el nombre." };
      const localidad = leerLocalidad(formData);
      if ("error" in localidad) return localidad;
      return { cambios: { nombre, provincia: localidad.provincia, canton: localidad.canton } };
    }
    case "descripcion": {
      const validas = new Set<string>(AMENIDADES_DISPONIBLES.map((a) => a.key));
      const amenidades = formData.getAll("amenidades").filter((v): v is AmenidadKey => typeof v === "string" && validas.has(v));
      return {
        cambios: {
          descripcion: texto("descripcion") || null,
          politica_cancelacion: texto("politica_cancelacion") || null,
          amenidades,
        },
      };
    }
    default:
      return { error: "No hay nada para guardar." };
  }
}
