import { RoleGate } from "@/components/auth/RoleGate";
import { UsersView } from "@/components/users/UsersView";

// Ajustes empieza solo con Usuarios (005); el requerimiento 007 agrega las demás secciones. Solo el administrador.
export default function SettingsPage() {
  return (
    <RoleGate role="Administrator">
      <div className="flex flex-col gap-6">
        <h1 data-testid="ajustes-titulo" className="font-titulo text-3xl font-bold text-azul-oscuro">
          Ajustes
        </h1>
        <UsersView />
      </div>
    </RoleGate>
  );
}
