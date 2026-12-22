import { redirect } from "next/navigation";

// Los horarios de una cancha se ven y se cambian en la Agenda
// (odd/tasks/pantallas-dueno.md). Redirect para no romper enlaces guardados.
export default async function HorariosDeCanchaPage({ params }: { params: Promise<{ canchaId: string }> }) {
  const { canchaId } = await params;
  redirect(`/admin/agenda?cancha=${encodeURIComponent(canchaId)}`);
}
