import type { InvoiceType, Role } from "@/lib/api/types";

export type Area = "intercom" | "electronics";

// Refleja Flt.Domain.AreaAccess. Solo decide qué mostrar: el servidor es quien niega el acceso de verdad.
const ACCESS: Record<Role, Area[]> = {
  Administrator: ["intercom", "electronics"],
  Technician: ["intercom"],
  Salesperson: ["electronics"],
};

export const areasFor = (role: Role): Area[] => (Object.hasOwn(ACCESS, role) ? ACCESS[role] : []);

export const canAccess = (role: Role, area: Area) => areasFor(role).includes(area);

export const roleLabel: Record<Role, string> = {
  Administrator: "Administrador",
  Technician: "Técnico",
  Salesperson: "Vendedor",
};

// Refleja los permisos por tipo de factura del servidor (020): Repair y NewEquipment con intercomunicación, Electronics con electrónicos.
const INVOICE_AREA: Record<InvoiceType, Area> = { Repair: "intercom", NewEquipment: "intercom", Electronics: "electronics" };

export const invoiceTypesFor = (role: Role): InvoiceType[] =>
  (Object.keys(INVOICE_AREA) as InvoiceType[]).filter((type) => canAccess(role, INVOICE_AREA[type]));
