import type { Metadata } from "next";
import Link from "next/link";
import { FeaturedProducts } from "@/components/catalog/FeaturedProducts";

export const metadata: Metadata = { title: "FLT Technologies · Intercomunicadores y control de acceso" };

const STEPS = ["Cuéntanos la falla y agrega fotos.", "Marca tu ubicación y mira el cobro de la visita.", "Elige una hora. Te avisamos por correo cuando la aprobemos."];

function IntercomIllustration() {
  return (
    <svg width="230" height="430" viewBox="0 0 230 430" role="img" aria-label="Estación de intercomunicador con cámara, bocina y botón de timbre" className="max-w-full">
      <rect x="14" y="16" width="208" height="410" rx="18" fill="#04143C" opacity="0.35" />
      <rect x="6" y="4" width="208" height="410" rx="18" fill="#C9CED8" />
      <rect x="14" y="12" width="192" height="394" rx="12" fill="#DDE1E8" />
      <circle cx="110" cy="92" r="52" fill="#04143C" />
      <circle cx="110" cy="92" r="34" fill="#1A2B57" />
      <circle cx="110" cy="92" r="18" fill="#04143C" />
      <circle cx="100" cy="81" r="6" fill="#E8EEFF" />
      <g fill="#04143C">
        {[178, 194, 210].flatMap((y) => [78, 94, 110, 126, 142].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="4" />))}
      </g>
      <circle cx="110" cy="292" r="46" fill="#F5F7FB" stroke="#04143C" strokeWidth="3" />
      <path d="M92 304H128C123 298 123 292 123 284A13 13 0 0 0 97 284C97 292 97 298 92 304ZM104 310A6 6 0 0 0 116 310" fill="none" stroke="#04143C" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="72" y="368" width="76" height="9" rx="4.5" fill="#2F6BFF" />
    </svg>
  );
}

/** Inicio (diseño inicio). La tienda de electrónicos (023) todavía no se muestra: no hay a dónde llevar al cliente. */
export default function HomePage() {
  return (
    <main data-testid="inicio" className="flex flex-1 flex-col">
      <section className="relative overflow-hidden bg-azul-oscuro text-white">
        <svg aria-hidden="true" viewBox="0 0 640 600" preserveAspectRatio="none" className="absolute right-0 top-0 hidden h-full w-[46%] md:block">
          <path d="M264 0H640V600H0Z" fill="#043CC8" />
        </svg>
        <div className="relative mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-6 py-12 md:py-[72px]">
          <div className="min-w-0 flex-[1_1_480px]">
            <h1 data-testid="inicio-titulo" className="max-w-[13em] text-balance font-titulo text-4xl font-extrabold leading-[1.08] md:text-[56px]">
              ¿Sabes quién llega antes de abrir?
            </h1>
            <p className="mt-5 max-w-[30em] text-[19px] text-azul-claro">Instalamos y reparamos intercomunicadores y control de acceso en casas, apartamentos y edificios.</p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link data-testid="inicio-comprar" href="/equipos" className="flex-[1_1_200px] rounded-md bg-white px-5 py-4 text-center font-semibold text-azul-oscuro hover:bg-azul-claro">
                Comprar equipos
              </Link>
              <Link data-testid="inicio-reparar" href="/reparar" className="flex-[1_1_200px] rounded-md border border-white bg-azul-oscuro px-5 py-4 text-center font-semibold text-white hover:bg-azul">
                Reparar mi equipo
              </Link>
            </div>
            <p className="mt-7 text-[15px] text-borde">Tienes problemas con tu intercomunicador/control de acceso? Necesitas una evaluación. Eliges la fecha y la hora y nosotros nos encargamos.</p>
          </div>
          <div className="flex flex-[1_1_320px] justify-center">
            <IntercomIllustration />
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-20 px-6 py-14 md:py-[72px]">
        <FeaturedProducts />
        <section className="flex flex-wrap items-start gap-x-16 gap-y-8">
          <div className="flex-[1_1_340px]">
            <h2 className="font-titulo text-[28px] font-bold leading-tight md:text-[32px]">¿Tu intercom dejó de funcionar?</h2>
            <p className="mb-6 mt-3 max-w-[28em] text-gris">Un técnico lo evalúa en tu casa, apartamento o edificio. Si decides proceder con la reparación luego de una cotización, descontamos el costo de la evaluación.</p>
            <Link data-testid="inicio-evaluacion" href="/reparar" className="inline-block rounded-md bg-azul px-[26px] py-4 font-semibold text-white hover:bg-azul-oscuro">
              Solicitar una evaluación
            </Link>
          </div>
          <ol className="m-0 flex-[1_1_480px] list-none p-0">
            {STEPS.map((step, i) => (
              <li key={step} className="flex gap-5 border-t border-borde py-[18px] last:border-b">
                <strong className="w-6 font-titulo text-xl text-azul">{i + 1}</strong>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
