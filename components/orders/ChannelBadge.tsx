import type { OrderChannel } from "@/lib/api/types";

/**
 * 028.5 (BOR-09, diseño completar-borrador-canal-panel-*): de dónde nació la orden. Lleva texto además del color:
 * «Chatbot» (azul con ícono) o «Web» (gris con borde). Sin dato del servidor se toma como Web.
 */
export function ChannelBadge({ channel, testId }: { channel?: OrderChannel; testId: string }) {
  if (channel === "Chatbot")
    return (
      <span data-testid={testId} className="inline-flex items-center gap-1 whitespace-nowrap rounded-[11px] border border-azul bg-azul-claro px-[9px] py-0.5 text-[13px] font-semibold leading-[1.4] text-azul">
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M3 4H17V13H9L5 17V13H3Z" />
        </svg>
        Chatbot
      </span>
    );
  return (
    <span data-testid={testId} className="inline-flex items-center whitespace-nowrap rounded-[11px] border border-borde-campo bg-white px-[9px] py-0.5 text-[13px] font-semibold leading-[1.4] text-gris">
      Web
    </span>
  );
}
