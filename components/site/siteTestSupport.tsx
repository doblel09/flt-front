import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";
import type { PublicBusinessDto } from "@/lib/api/types";
import { BusinessProvider } from "@/lib/site/business";

export const FULL: PublicBusinessDto = { name: "FLT Technologies", phone: "809-555-0100", whatsApp: "+1 809 555 0101", email: "ventas@flt.example", city: "Santo Domingo Este" };
export const EMPTY: PublicBusinessDto = { name: "FLT Technologies", phone: "", whatsApp: "", email: "", city: "Santo Domingo Este" };

export const getPublicBusiness = vi.fn();
export const pathname = vi.fn<() => string>(() => "/");

/** Dibuja con los datos públicos del negocio ya resueltos por la API simulada. */
export function renderWithBusiness(ui: ReactElement, business: PublicBusinessDto | Error = FULL) {
  if (business instanceof Error) getPublicBusiness.mockRejectedValue(business);
  else getPublicBusiness.mockResolvedValue(business);
  return render(<BusinessProvider>{ui}</BusinessProvider>);
}
