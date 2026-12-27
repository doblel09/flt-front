import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Nosotros · FLT Technologies" };

const SERVICES = [
  { title: "Instalamos", text: "Videoporteros, intercoms y control de acceso para casas, apartamentos y edificios. El precio de cada equipo incluye la instalación.", link: { id: "equipos", href: "/equipos", label: "Ver equipos" } },
  { title: "Reparamos", text: "Equipos de intercomunicación y control de acceso Kocom, Golmar, Commax y otras marcas. Primero hacemos una evaluación en el lugar.", link: { id: "reparar", href: "/reparar", label: "Solicitar una evaluación" } },
  { title: "Vendemos electrónicos", text: "Móviles, laptops, consolas y accesorios, nuevos y usados. De cada usado describimos su condición antes de que ordenes.", link: { id: "electronicos", href: "/electronicos", label: "Ver electrónicos" } },
];

const EXPECT = [
  ["El cobro, antes de la visita", "Ves cuánto cuesta la visita antes de enviar tu solicitud."],
  ["Una hora confirmada", "Calculamos el viaje entre visitas para llegar a la hora acordada."],
  ["Garantía por escrito", "Tu factura indica qué cubre y hasta cuándo."],
];

/** Nosotros (diseño nosotros). Los enlaces a equipos (019) y a la tienda de electrónicos (023) existen; la foto del equipo no existe. */
export default function AboutPage() {
  return (
    <main data-testid="nosotros" className="flex flex-1 flex-col">
      <section className="bg-azul-oscuro text-white">
        <div className="mx-auto max-w-[1200px] px-6 py-12 md:py-16">
          <h1 data-testid="nosotros-titulo" className="max-w-[20em] text-balance font-titulo text-[32px] font-extrabold leading-[1.12] md:text-[46px]">
            Nos ocupamos de la entrada de tu casa y tu edificio
          </h1>
          <p className="mt-[18px] max-w-[34em] text-lg text-azul-claro">Llevamos más de 25 años trabajando con intercomunicadores. Ofrecemos un servicio de calidad a precios competitivos.</p>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-16 px-6 pb-20 pt-14 md:pt-16">
        <section>
          <h2 className="mb-[22px] font-titulo text-[28px] font-bold leading-tight">Lo que hacemos</h2>
          <div className="border-b border-borde">
            {SERVICES.map((s) => (
              <div key={s.title} className="flex flex-wrap gap-x-10 gap-y-2 border-t border-borde py-[26px]">
                <h3 className="flex-[1_1_260px] text-xl font-semibold">{s.title}</h3>
                <div className="flex-[2_1_420px]">
                  <p className="max-w-[40em]">{s.text}</p>
                  {s.link && (
                    <Link data-testid={`nosotros-${s.link.id}`} href={s.link.href} className="inline-block pt-3 font-semibold text-azul underline hover:text-azul-oscuro">
                      {s.link.label}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-titulo text-[28px] font-bold leading-tight">Lo que puedes esperar</h2>
          <ul className="mt-[22px] grid list-none grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-x-10 gap-y-7 p-0">
            {EXPECT.map(([title, text]) => (
              <li key={title}>
                <strong className="text-lg font-semibold">{title}</strong>
                <p className="mt-1.5 text-gris">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-wrap items-center gap-x-10 gap-y-5 rounded-xl bg-azul-claro px-6 py-[34px] md:px-9">
          <div className="flex-[1_1_420px]">
            <h2 className="font-titulo text-2xl font-bold leading-tight">Dónde trabajamos</h2>
            <p data-testid="nosotros-zona" className="mt-2">Santo Domingo Este y zonas cercanas. Si estás más lejos, escríbenos y lo coordinamos.</p>
          </div>
          <Link data-testid="nosotros-contacto" href="/contacto" className="rounded-md bg-azul px-[26px] py-4 font-semibold text-white hover:bg-azul-oscuro">
            Ir a contacto
          </Link>
        </section>
      </div>
    </main>
  );
}
