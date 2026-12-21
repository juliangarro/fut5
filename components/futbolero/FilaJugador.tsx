import Link from "@/components/shared/Enlace";
import { Avatar } from "@/components/shared/Avatar";

export function FilaJugador({
  id,
  nombre,
  fotoUrl,
  children,
}: {
  id: string;
  nombre: string;
  fotoUrl: string | null;
  children?: React.ReactNode;
}) {
  return (
    // En el teléfono, con dos botones al lado el nombre quedaba en "Caro…":
    // los botones bajan a otra línea cuando no caben y el nombre se lee entero.
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
      <Link href={`/futbolero/jugadores/${id}`} className="flex min-w-0 flex-1 basis-40 items-center gap-3">
        <Avatar nombre={nombre} fotoUrl={fotoUrl} />
        <span className="truncate font-semibold">{nombre}</span>
      </Link>
      {children && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
    </li>
  );
}
