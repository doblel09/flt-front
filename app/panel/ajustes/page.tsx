import { AreaGate } from "@/components/auth/AreaGate";
import { SettingsPageContent } from "@/components/settings/SettingsPageContent";

// Ajustes (007): técnico y administrador entran; Usuarios y los datos del negocio son solo del administrador.
// El servidor exige cada permiso en cada petición.
export default function SettingsPage() {
  return (
    <AreaGate area="intercom">
      <SettingsPageContent />
    </AreaGate>
  );
}
