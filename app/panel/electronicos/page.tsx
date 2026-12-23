import { AreaGate } from "@/components/auth/AreaGate";

// Provisional: las pantallas de la tienda llegan con los requerimientos del área.
export default function ElectronicsPage() {
  return (
    <AreaGate area="electronics">
      <h1 data-testid="panel-electronicos-titulo" className="font-titulo text-2xl font-bold text-azul-oscuro">
        Electrónicos
      </h1>
    </AreaGate>
  );
}
