/** Las cifras de un número de WhatsApp (wa.me las pide sin signos y con el código del país). Vacío si no sirve. */
export function whatsAppDigits(number: string | null | undefined): string {
  const digits = (number ?? "").replace(/\D/g, "");
  return digits.length < 8 ? "" : digits;
}

const PAGES: [prefix: string, subject: string][] = [
  ["/nosotros", "la página Nosotros"],
  ["/contacto", "la página de contacto"],
  ["/terminos", "los términos y el uso de datos"],
  ["/equipos", "el catálogo de equipos"],
  ["/reparar", "la solicitud de reparación"],
  ["/mi-orden", "el seguimiento de mi orden"],
];

/** Lo que el cliente estaba viendo, según la ruta. Más adelante el equipo (019, 023) se pasa directo a `siteWhatsAppLink`. */
export function pageSubject(pathname: string): string {
  if (pathname === "/") return "la página de inicio";
  return PAGES.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1] ?? "el sitio";
}

/** Enlace a WhatsApp con un mensaje que menciona la página o el equipo. Sin número no hay enlace: no se inventa uno. */
export function siteWhatsAppLink(number: string | null | undefined, subject: string): string | null {
  const digits = whatsAppDigits(number);
  if (!digits) return null;
  const text = `Hola, estoy viendo ${subject} en el sitio de FLT Technologies.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
