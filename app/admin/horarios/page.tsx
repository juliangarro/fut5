import { redirect } from "next/navigation";

// Horarios y Reservas se unieron en Agenda (odd/tasks/pantallas-dueno.md).
// Se deja este redirect para no romper enlaces guardados.
export default function HorariosAdminPage() {
  redirect("/admin/agenda");
}
