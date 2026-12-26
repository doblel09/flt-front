import { dayName } from "@/lib/availability/blocks";
import type { DraftLineDto, PublicDraftDto } from "@/lib/api/types";
import { SYMPTOMS } from "@/lib/repair/labels";
import { pesos } from "@/lib/visits/money";

const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Lo que vale el borrador hoy: solo las líneas que todavía se venden. */
export const draftTotal = (lines: DraftLineDto[]) => lines.reduce((sum, l) => sum + (l.available && l.unitPrice !== null ? l.unitPrice * l.quantity : 0), 0);

function Row({ testId, label, children }: { testId: string; label: string; children: React.ReactNode }) {
  return (
    <div data-testid={testId} className="border-t border-borde py-3 first:border-t-0 first:pt-0">
      <dt className="text-gris">{label}</dt>
      <dd className="break-words text-lg text-azul-oscuro">{children}</dd>
    </div>
  );
}

/**
 * Lo que armó el chat (BOR-04, diseños completar-borrador-*): sin datos personales y sin el precio de la visita, que se calcula con la dirección.
 * Los textos del cliente (síntomas) se muestran siempre como texto.
 */
export function DraftSummary({ draft }: { draft: PublicDraftDto }) {
  const title = draft.type === "Repair" ? "Tu solicitud" : draft.type === "Installation" ? "Tu pedido" : "Tu orden";
  const lines = draft.lines ?? [];
  const symptoms = (draft.repair?.symptoms ?? []).map((s) => SYMPTOMS.find((x) => x.value === s)?.label ?? s);

  return (
    <section data-testid="completar-resumen" className="rounded-xl border border-borde bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-titulo text-xl font-semibold text-azul-oscuro">{title}</h2>
        <span data-testid="completar-insignia" className="rounded-full bg-azul-claro px-3 py-1 text-sm font-semibold text-azul">
          Preparado en el chat
        </span>
      </div>

      <dl>
        {draft.type === "Repair" && draft.repair ? (
          <>
            <Row testId="completar-resumen-servicio" label="Servicio">Evaluación de intercomunicador</Row>
            <Row testId="completar-resumen-equipo" label="Equipo">
              <span className="break-words">{[draft.repair.brandName, draft.repair.model].filter(Boolean).join(" · ")}</span>
            </Row>
            <Row testId="completar-resumen-sintomas" label="Síntomas">
              <span className="break-words">{symptoms.join(", ")}</span>
              {draft.repair.description ? <span className="mt-1 block whitespace-pre-line break-words text-base text-gris">{draft.repair.description}</span> : null}
            </Row>
            {draft.repair.photoCount > 0 ? (
              <Row testId="completar-resumen-fotos" label="Fotos del chat">
                {draft.repair.photoCount === 1 ? "1 foto del chat" : `${draft.repair.photoCount} fotos del chat`}
              </Row>
            ) : null}
          </>
        ) : (
          <>
            <div data-testid="completar-resumen-lineas" className="pb-3">
              <dt className="text-gris">{draft.type === "Installation" ? "Equipos" : "Electrónicos"}</dt>
              <dd>
                <ul className="mt-1 flex flex-col gap-2">
                  {lines.map((l) => (
                    <li key={l.productId} data-testid={`completar-linea-${l.productId}`} className="flex items-baseline justify-between gap-4">
                      <span className="min-w-0 break-words text-lg text-azul-oscuro">
                        {l.name}
                        <span className="block text-base text-gris">
                          {l.available && l.unitPrice !== null ? `${l.quantity} × ${pesos(l.unitPrice)}` : `× ${l.quantity}`}
                        </span>
                      </span>
                      {l.available && l.unitPrice !== null ? (
                        <span className="shrink-0 font-semibold text-azul-oscuro">{pesos(l.unitPrice * l.quantity)}</span>
                      ) : (
                        <span className="shrink-0 font-semibold text-rojo">Agotado</span>
                      )}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
            <div data-testid="completar-resumen-total" className="flex items-baseline justify-between border-t border-borde py-3 font-titulo text-xl font-bold text-azul-oscuro">
              <dt>{draft.type === "Installation" ? "Total equipos" : "Total"}</dt>
              <dd>{pesos(draftTotal(lines))}</dd>
            </div>
            {draft.type === "Installation" ? <Row testId="completar-resumen-instalacion" label="Instalación">Incluida</Row> : null}
          </>
        )}

        {draft.requestedDate ? (
          <div data-testid="completar-resumen-dia" className="border-t border-borde py-3">
            <dt className="text-gris">Día elegido en el chat</dt>
            <dd>
              <span className="block text-lg text-azul-oscuro">{capital(dayName(draft.requestedDate))}</span>
              <span className="block text-gris">Aquí eliges la hora.</span>
            </dd>
          </div>
        ) : null}

        {draft.type === "Repair" ? <Row testId="completar-resumen-costo" label="Costo de la visita">Se calcula con tu dirección.</Row> : null}
      </dl>

      {draft.type === "Installation" ? (
        <p data-testid="completar-resumen-pago-inicial" className="border-t border-borde py-3 text-gris">
          Después de aprobar el proyecto acordamos contigo un pago inicial. El resto se paga contra entrega.
        </p>
      ) : null}

      <p data-testid="completar-resumen-vence" className="border-t border-borde pt-3 text-gris">
        Este enlace es privado y vence en 24 horas.
      </p>
    </section>
  );
}
