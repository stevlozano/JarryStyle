import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/components/register-form";
import { getCurrentUser } from "@/server/auth/dal";
import { generatePassword } from "@/lib/password-policy";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function RegistroPage() {
  // Sin redirección: tras crear la cuenta la sesión ya existe y el formulario debe mostrar las credenciales
  const user = await getCurrentUser();
  // La contraseña segura se genera en el servidor y llega ya escrita al formulario
  return (
    <>
      <h1 className="font-display text-5xl">Crea tu cuenta</h1>
      <p className="mb-8 mt-2 text-sm text-muted">Solo tu nombre y tu celular. El sistema crea tu correo de acceso y una contraseña segura.</p>
      <RegisterForm initialPassword={generatePassword(14)} signedInAs={user?.name ?? null} />
    </>
  );
}
