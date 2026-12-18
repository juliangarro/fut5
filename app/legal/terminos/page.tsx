import { DocumentoLegal } from "@/components/legal/DocumentoLegal";

export default function TerminosPage() {
  return (
    <DocumentoLegal titulo="Términos de uso">
      <h2>Qué es Dale Cancha</h2>
      <p>
        Una plataforma que conecta jugadores con canchas de fútbol 5. El contrato de alquiler de la cancha es entre
        vos y el dueño de la cancha.
      </p>
      <h2>Pagos</h2>
      <p>
        Pagás directamente al dueño por SINPE Móvil. Dale Cancha no recibe ni guarda tu dinero. Tu reserva queda
        confirmada cuando el dueño valida tu comprobante.
      </p>
      <h2>Cancelaciones</h2>
      <p>Cada cancha publica su propia política de cancelación y se aplica la que esté vigente al reservar.</p>
      <h2>Uso correcto</h2>
      <p>
        No subas comprobantes falsos ni contenido ofensivo en reseñas o perfiles. Podemos suspender cuentas que lo
        hagan.
      </p>
      <h2>Contacto</h2>
      <p>[correo de soporte]</p>
    </DocumentoLegal>
  );
}
