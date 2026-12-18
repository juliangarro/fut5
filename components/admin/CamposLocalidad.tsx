import { PROVINCIAS } from "@/lib/localidad";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Provincia + cantón de la cancha (odd/tasks/fase-1-2.md S4). Lo usan para filtrar los jugadores. */
export function CamposLocalidad({ provincia, canton }: { provincia?: string | null; canton?: string | null }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="provincia">Provincia</Label>
        <select
          id="provincia"
          name="provincia"
          defaultValue={provincia ?? ""}
          className="h-11 rounded-fila border border-border bg-background px-3 text-base"
        >
          <option value="">Elegí…</option>
          {PROVINCIAS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="canton">Cantón</Label>
        <Input id="canton" name="canton" defaultValue={canton ?? ""} placeholder="Ej. Santo Domingo" maxLength={60} />
      </div>
    </div>
  );
}
