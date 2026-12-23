import type { ProductCategory, PropertyType } from "@/lib/api/types";

export const CATEGORIES: { value: ProductCategory; label: string }[] = [
  { value: "VideoIntercom", label: "Videoporteros" },
  { value: "AudioIntercom", label: "Intercoms de audio" },
  { value: "AccessControl", label: "Control de acceso" },
];

/** Las del formulario del panel: agrega «Repuestos» (020), que el catálogo público no ofrece. */
export const PANEL_CATEGORIES: { value: ProductCategory; label: string }[] = [...CATEGORIES, { value: "SparePart", label: "Repuestos" }];

export const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: "House", label: "Casa" },
  { value: "Apartment", label: "Apartamento" },
  { value: "Building", label: "Edificio" },
];

/** RD$6,500 (sin centavos si no los tiene). */
export const money = (n: number) => `RD$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export function installText(minutes: number): string | null {
  if (!minutes || minutes <= 0) return null;
  return `${minutes} min`;
}
