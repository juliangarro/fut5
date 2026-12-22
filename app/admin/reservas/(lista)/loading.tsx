import { ChipsCarga, ListaCarga, MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoReservas() {
  return (
    <PantallaCarga className={MARCO}>
      <TituloCarga titulo="Todas las reservas" volver={{ href: "/admin/agenda", etiqueta: "Volver a la agenda" }} />
      <ChipsCarga />
      <ListaCarga filas={5} />
    </PantallaCarga>
  );
}
