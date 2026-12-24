import { Suspense } from "react";
import { RegisterForm } from "./RegisterForm";

export const metadata = { title: "Crear cuenta" };

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
