import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { RecoverForm } from "@/components/auth/RecoverForm";

export const metadata: Metadata = { title: "Recuperar acceso | FLT Technologies" };

export default function RecoverPage() {
  return (
    <AuthCard title="Cambia tu contraseña">
      <RecoverForm />
    </AuthCard>
  );
}
