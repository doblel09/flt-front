import type { Role } from "@/lib/api/types";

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
