import { ListaCarga, MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoResenas() {
  return (
    <PantallaCarga className={MARCO}>
      <TituloCarga titulo="Reseñas" volver={{ href: "/admin/mas", etiqueta: "Volver a Más" }} />
      <ListaCarga filas={4} conAvatar />
    </PantallaCarga>
  );
}
