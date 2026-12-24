import { areasFor, canAccess } from "@/lib/auth/areas";
import type { Role } from "@/lib/api/types";

export type MenuEntry = { href: string; label: string; testId: string };

/** Las áreas del menú, en el orden del diseño. Solo las que el rol puede ver (el servidor es quien niega el acceso de verdad). */
export function menuFor(role: Role): MenuEntry[] {
  const areas = areasFor(role);
  const any = areas.length > 0;
  const entries: (MenuEntry | false)[] = [
    areas.includes("intercom") && { href: "/panel/intercomunicacion", label: "Intercomunicación", testId: "panel-menu-intercomunicacion" },
    areas.includes("electronics") && { href: "/panel/electronicos", label: "Electrónicos", testId: "panel-menu-electronicos" },
    any && { href: "/panel/ordenes", label: "Órdenes", testId: "panel-menu-ordenes" },
    any && { href: "/panel/agenda", label: "Agenda", testId: "panel-menu-agenda" },
    any && { href: "/panel/disponibilidad", label: "Disponibilidad", testId: "panel-menu-disponibilidad" },
    any && { href: "/panel/facturas", label: "Facturas", testId: "panel-menu-facturas" },
    any && { href: "/panel/catalogo", label: "Catálogo", testId: "panel-menu-catalogo" },
    role === "Administrator" && { href: "/panel/puntos-recogida", label: "Puntos de recogida", testId: "panel-menu-puntos-recogida" },
    canAccess(role, "intercom") && { href: "/panel/ajustes", label: "Ajustes", testId: "panel-menu-ajustes" },
  ];
  return entries.filter((e): e is MenuEntry => e !== false);
}

/** El área actual: la ruta es la del menú o está dentro de ella (p. ej. el detalle de una orden). */
export const isCurrent = (pathname: string | null, href: string) => pathname === href || (pathname?.startsWith(`${href}/`) ?? false);
