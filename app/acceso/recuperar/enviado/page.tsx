import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { LinkSent } from "@/components/auth/LinkSent";

export const metadata: Metadata = { title: "Enlace enviado | FLT Technologies" };

export default function LinkSentPage() {
  return (
    <AuthCard title="Revisa tu correo">
      <LinkSent />
    </AuthCard>
  );
}
