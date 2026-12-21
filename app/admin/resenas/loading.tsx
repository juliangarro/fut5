import { ListaCarga, MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoResenas() {
  return (
    <PantallaCarga className={MARCO}>
      <TituloCarga titulo="Reseñas" />
      <ListaCarga filas={4} conAvatar />
    </PantallaCarga>
  );
}
