import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Términos y uso de tus datos · FLT Technologies" };

const DATA: [string, string][] = [
  ["Nombre, celular y correo", "Confirmar tu orden, coordinar la visita y enviarte la factura."],
  ["Dirección, ciudad y referencias", "Llegar al lugar de la visita."],
  ["Ubicación en el mapa", "Calcular la distancia, el cobro de la reparación y las horas disponibles."],
  ["Síntomas y fotos del equipo", "Preparar la evaluación antes de llegar."],
  ["Comprobante de pago", "Verificar tu transferencia."],
];

const CONDITIONS = [
  "Toda cita queda pendiente hasta que la aprobemos.",
  "Puedes cancelar hasta 6 horas antes de la cita.",
  "La evaluación se paga después de recibir la visita y se descuenta si decides proceder con la reparación luego de una cotización.",
  "Las instalaciones requieren un pago inicial acordado contigo; el resto se paga contra entrega.",
  "Si no recoges un electrónico, la orden se cancela 48 horas después de la hora elegida.",
  "La garantía de cada servicio aparece en tu factura.",
];

/** Términos y uso de tus datos (diseño terminos-y-datos). Versión 1. */
export default function TermsPage() {
  return (
    <main data-testid="terminos" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-5 py-10">
      <header>
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Términos y uso de tus datos</h1>
        <p className="mt-3 text-gris">
          Pedimos solo los datos que necesitamos para atender tu orden. No los vendemos ni los usamos para publicidad de otras empresas. Responsable: FLT Technologies, Santo Domingo Este. Versión 1.
        </p>
      </header>

      <section>
        <h2 className="font-titulo text-xl font-semibold text-azul-oscuro">Qué datos usamos y para qué</h2>
        <dl className="mt-3 overflow-hidden rounded-lg border border-borde bg-white">
          {DATA.map(([what, why]) => (
            <div key={what} className="border-b border-borde px-4 py-3 last:border-b-0">
              <dt className="font-semibold">{what}</dt>
              <dd className="text-gris">{why}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="font-titulo text-xl font-semibold text-azul-oscuro">Quién puede verlos</h2>
        <p className="mt-3">
          El personal de FLT Technologies que atiende tu orden. También los procesan, solo para prestarnos el servicio, nuestros proveedores de mapas, correo y conexión, que pueden estar fuera de la República Dominicana. Si nos escribes por WhatsApp, también aplican las condiciones de WhatsApp. Si usas el chatbot, un servicio de inteligencia artificial procesa la conversación. Contamos las visitas a la web sin cookies ni datos que te identifiquen.
        </p>
      </section>

      <section>
        <h2 className="font-titulo text-xl font-semibold text-azul-oscuro">Cuánto tiempo los guardamos</h2>
        <p className="mt-3">Guardamos los datos y las fotos de tu orden por 60 días después de cerrarla. Tu factura se conserva mientras dure la garantía y por el tiempo que exija la ley.</p>
      </section>

      <section>
        <h2 className="font-titulo text-xl font-semibold text-azul-oscuro">Tus derechos</h2>
        <p className="mt-3">
          Puedes pedirnos ver, corregir o eliminar tus datos, y retirar tu autorización, según la Ley 172‑13. Podemos conservar lo que otra ley nos obligue a guardar.{" "}
          <Link data-testid="terminos-contacto" href="/contacto#datos" className="font-medium text-azul underline hover:text-azul-oscuro">
            Cómo pedirlo en Contacto
          </Link>
        </p>
      </section>

      <section>
        <h2 className="font-titulo text-xl font-semibold text-azul-oscuro">Condiciones de las órdenes</h2>
        <ul className="mt-3 list-disc pl-6">
          {CONDITIONS.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
