import { MARCO, NumerosCarga, PantallaCarga, SeccionCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoCliente() {
  return (
    <PantallaCarga className={MARCO}>
      <TituloCarga volver={{ href: "/admin/clientes", etiqueta: "Volver", atras: true }} />
      <NumerosCarga />
      <SeccionCarga filas={4} />
    </PantallaCarga>
  );
}
