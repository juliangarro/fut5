import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { idsDeFutboleros, nombreCliente } from "@/lib/clienteReserva";
import { rangoPeriodo, PERIODOS, type PeriodoKey } from "@/lib/insights";

const ENCABEZADO = ["Cancha", "Fecha", "Hora", "Cliente", "Estado", "Monto"];

function celda(valor: string) {
  // Prefijo de comilla simple si empieza con un carácter que Excel/Sheets
  // interpreta como inicio de fórmula (CSV/formula injection vía nombre de
  // usuario o cancha, que son texto libre controlado por el usuario).
  const neutralizado = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  if (/["\t\r\n]/.test(neutralizado)) return `"${neutralizado.replace(/"/g, '""')}"`;
  return neutralizado;
}

/**
 * UTF-16 con tabuladores: es la forma de CSV que Excel abre bien con doble
 * clic en cualquier idioma. Con comas, un Excel en español deja todo en una
 * columna, y en UTF-8 sin marca rompe las tildes.
 */
function archivo(filas: string[][], nombre: string) {
  const texto = [ENCABEZADO, ...filas].map((f) => f.map(celda).join("\t")).join("\r\n");
  return new NextResponse(new Uint8Array(Buffer.from(`\ufeff${texto}\r\n`, "utf16le")), {
    headers: {
      "Content-Type": "text/csv; charset=utf-16le",
      // Sin este header el navegador muestra el texto en vez de descargarlo.
      "Content-Disposition": `attachment; filename="${nombre}"`,
    },
  });
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const periodoParam = (request.nextUrl.searchParams.get("periodo") ?? "30") as PeriodoKey;
  const dias = PERIODOS[periodoParam] ?? 30;
  const { desde, hasta } = rangoPeriodo(dias);

  const { data: canchas } = await supabase.from("canchas").select("id, nombre").eq("admin_id", user.id);
  const canchaIds = (canchas ?? []).map((c) => c.id);
  const canchaPorId = new Map((canchas ?? []).map((c) => [c.id, c.nombre]));
  const nombre = `reservas_${desde}_a_${hasta}.csv`;
  if (canchaIds.length === 0) return archivo([], nombre);

  const { data: slots } = await supabase
    .from("slots")
    .select("id, fecha, hora_inicio, cancha_id")
    .in("cancha_id", canchaIds)
    .gte("fecha", desde)
    .lte("fecha", hasta);
  const slotPorId = new Map((slots ?? []).map((s) => [s.id, s]));
  const slotIds = (slots ?? []).map((s) => s.id);

  const { data: reservas } = slotIds.length
    ? await supabase
        .from("reservas")
        .select("futbolero_id, cliente_nombre, estado, monto, slot_id")
        .in("slot_id", slotIds)
        .order("slot_id")
    : { data: [] };

  const futboleroIds = idsDeFutboleros(reservas ?? []);
  const { data: futboleros } = futboleroIds.length
    ? await supabase.from("usuarios").select("id, nombre").in("id", futboleroIds)
    : { data: [] };
  const nombrePorId = new Map((futboleros ?? []).map((f) => [f.id, f.nombre]));

  const filas = (reservas ?? []).map((r) => {
    const slot = slotPorId.get(r.slot_id);
    return [
      canchaPorId.get(slot?.cancha_id ?? "") ?? "",
      slot?.fecha ?? "",
      slot?.hora_inicio.slice(0, 5) ?? "",
      nombreCliente(r, nombrePorId),
      r.estado,
      String(r.monto),
    ];
  });

  return archivo(filas, nombre);
}
