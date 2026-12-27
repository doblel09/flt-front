import { RoleGate } from "@/components/auth/RoleGate";
import { FailedEmailsView } from "@/components/emails/FailedEmailsView";

// Se llega desde el aviso de «Hoy» (requerimiento 014); hasta entonces, por su dirección. Solo el administrador.
export default function FailedEmailsPage() {
  return (
    <RoleGate role="Administrator">
      <FailedEmailsView />
    </RoleGate>
  );
}
