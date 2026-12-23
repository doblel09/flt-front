import { AreaGate } from "@/components/auth/AreaGate";

// Provisional: las pantallas de intercomunicadores llegan con los requerimientos del área.
export default function IntercomPage() {
  return (
    <AreaGate area="intercom">
      <h1 data-testid="panel-intercomunicacion-titulo" className="font-titulo text-2xl font-bold text-azul-oscuro">
        Intercomunicación
      </h1>
    </AreaGate>
  );
}
