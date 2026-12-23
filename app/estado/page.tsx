import type { Metadata } from "next";
import { ServiceStatus } from "./ServiceStatus";

export const metadata: Metadata = { title: "Estado del servicio · FLT Technologies" };

export default function StatusPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-10">
      <h1 data-testid="estado-titulo" className="font-titulo text-2xl font-bold text-azul-oscuro">
        Estado del servicio
      </h1>
      <ServiceStatus />
    </main>
  );
}
