import type { Metadata } from "next";
import { AccessFlow } from "./AccessFlow";

export const metadata: Metadata = { title: "Acceso | FLT Technologies" };

export default function AccessPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
      <h1 data-testid="acceso-titulo" className="font-titulo text-2xl font-bold text-azul-oscuro">
        Acceso al panel
      </h1>
      <AccessFlow />
    </main>
  );
}
