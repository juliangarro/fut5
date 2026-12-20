import { SetPasswordForm } from "./SetPasswordForm";

// Se llega acá desde una invitación (cuenta nueva) o desde "¿Olvidaste tu
// contraseña?" (?modo=recuperar); el texto cambia según el caso.
export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ modo?: string }> }) {
  const { modo } = await searchParams;
  return <SetPasswordForm recuperar={modo === "recuperar"} />;
}
