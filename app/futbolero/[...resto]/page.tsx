import { notFound } from "next/navigation";

// Una dirección que no existe cae en el not-found de esta sección, con el menú
// a la vista. Sin esto, Next muestra el de la raíz y no hay cómo seguir.
export default function NoExiste() {
  notFound();
}
