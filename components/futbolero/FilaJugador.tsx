import Link from "next/link";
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
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <Link href={`/futbolero/jugadores/${id}`} className="flex min-w-0 items-center gap-3">
        <Avatar nombre={nombre} fotoUrl={fotoUrl} />
        <span className="truncate font-semibold">{nombre}</span>
      </Link>
      <div className="flex shrink-0 gap-2">{children}</div>
    </li>
  );
}
