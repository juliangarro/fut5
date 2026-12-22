import { cn } from "@/lib/utils";

/** Chip para elegir entre las canchas del dueño (Agenda, ficha de la cancha y lista de reservas). */
export function claseChip(activo: boolean): string {
  return cn(
    "flex min-h-11 items-center rounded-full border px-4 text-[16px]",
    activo ? "border-brand bg-terracota-100 font-bold" : "border-border hover:bg-accent"
  );
}
