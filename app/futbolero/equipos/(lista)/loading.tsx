import { ListaCarga, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoEquipos() {
  return (
    <PantallaCarga className="flex flex-col gap-5 px-5 pt-[52px] pb-6">
      <TituloCarga titulo="Mis equipos" volver={{ href: "/futbolero/perfil", etiqueta: "Volver al perfil" }} className="lg:text-2xl" />
      <ListaCarga filas={3} conAvatar />
    </PantallaCarga>
  );
}
