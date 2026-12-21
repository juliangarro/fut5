import { DocumentoLegal } from "@/components/legal/DocumentoLegal";

// Estructura según el art. 5 de la Ley 8968 (información previa al
// consentimiento). Los corchetes son datos que tiene que completar quien
// opera la plataforma; el abogado revisa todo el texto antes de publicarlo.
export default function PrivacidadPage() {
  return (
    <DocumentoLegal titulo="Aviso de privacidad">
      <h2>Quién es responsable de tus datos</h2>
      <p>[Nombre o razón social, cédula y dirección de quien opera Dale Cancha]. Contacto: [correo de privacidad].</p>

      <h2>Qué datos recogemos</h2>
      <ul>
        <li>Nombre, correo y, si lo das, teléfono, foto y posición en la que jugás.</li>
        <li>Tus reservas: cancha, día, hora, monto y estado.</li>
        <li>Las capturas de comprobantes SINPE que subís para pagar.</li>
        <li>Tus reseñas, amistades y equipos, si usás esas funciones.</li>
      </ul>

      <h2>Para qué los usamos</h2>
      <ul>
        <li>Gestionar tus reservas y que el dueño de la cancha valide tu pago.</li>
        <li>Mandarte avisos sobre tus reservas.</li>
        <li>Mostrar tu perfil a otros jugadores según la privacidad que elijas.</li>
        <li>Estadísticas de uso de cada cancha para su dueño.</li>
      </ul>

      <h2>Con quién se comparten</h2>
      <p>
        El dueño de cada cancha donde reservás ve tu nombre, tu teléfono, tu comprobante y tu historial de reservas
        en su cancha. No vendemos tus datos. Los guardamos con proveedores de infraestructura que solo los procesan
        por cuenta nuestra: [listar proveedores y país].
      </p>

      <h2>Qué es obligatorio</h2>
      <p>
        Nombre, correo y comprobante de pago son necesarios para reservar; sin ellos no podés usar la app. Teléfono,
        foto y posición son opcionales.
      </p>

      <h2>Tus derechos</h2>
      <p>
        Podés pedir acceso, rectificación o eliminación de tus datos escribiendo a [correo de privacidad]. Respondemos
        en un plazo máximo de 5 días hábiles.
      </p>
    </DocumentoLegal>
  );
}
