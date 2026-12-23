import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { SetPasswordForm } from "@/components/auth/SetPasswordForm";

export const metadata: Metadata = { title: "Crear contraseña | FLT Technologies" };

export default function SetPasswordPage() {
  return (
    <AuthCard title="Crea tu contraseña">
      <SetPasswordForm />
    </AuthCard>
  );
}
