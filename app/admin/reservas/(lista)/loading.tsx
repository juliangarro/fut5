import { ChipsCarga, ListaCarga, MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoReservas() {
  return (
    <PantallaCarga className={MARCO}>
      <TituloCarga titulo="Reservas" accion />
      <ChipsCarga />
      <ListaCarga filas={5} />
    </PantallaCarga>
  );
}
