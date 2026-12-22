import { redirect } from "next/navigation";

// La información de la cancha se edita por renglón desde su ficha
// (odd/tasks/pantallas-dueno.md). Redirect para no romper enlaces guardados.
export default async function InfoCanchaPage({ params }: { params: Promise<{ canchaId: string }> }) {
  const { canchaId } = await params;
  redirect(`/admin/canchas/${encodeURIComponent(canchaId)}`);
}
