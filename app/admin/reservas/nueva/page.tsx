import { redirect } from "next/navigation";

// Una reserva se anota tocando la hora libre en la Agenda
// (odd/tasks/pantallas-dueno.md). Redirect para no romper enlaces guardados.
export default function NuevaReservaManualPage() {
  redirect("/admin/agenda");
}
