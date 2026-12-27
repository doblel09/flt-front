/**
 * Cabeceras de seguridad de la web (028.9, END-05).
 *
 * Los orígenes salen del entorno y se fijan al compilar (`next.config.ts` las evalúa en `next build`):
 *  - `NEXT_PUBLIC_API_URL`: la misma variable que usa `lib/api/client.ts`, así el navegador y el cliente del contenedor hablan con el mismo origen.
 *  - `STORAGE_PUBLIC_ORIGIN`: el origen de las URL temporales de las fotos (Garage). En producción es el subdominio de archivos.
 *
 * Los scripts y estilos en línea los necesita Next (arranque de React y datos de cada página). La guía de Next 16 pide nonce, pero el
 * nonce obliga a que toda página se genere en cada petición y es incompatible con `cacheComponents` y la renderización parcial que usa
 * este sitio. Por eso se usa la opción «sin nonce» de la guía: 'unsafe-inline' sin comodines, sin `eval` en producción y sin orígenes ajenos.
 */

export type SecurityOrigins = { api: string | null; storage: string | null };

const DEFAULT_API = "http://localhost:5080";
const DEFAULT_STORAGE = "http://localhost:3900";

/** Solo el origen (esquema, servidor y puerto) de una URL http o https; cualquier otra cosa no se agrega a la política. */
export function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.origin : null;
  } catch {
    return null;
  }
}

export function resolveOrigins(env: Record<string, string | undefined>): SecurityOrigins {
  return {
    api: originOf(env.NEXT_PUBLIC_API_URL || DEFAULT_API),
    storage: originOf(env.STORAGE_PUBLIC_ORIGIN || DEFAULT_STORAGE),
  };
}

export function buildContentSecurityPolicy({ api, storage, development }: SecurityOrigins & { development: boolean }): string {
  const unique = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => Boolean(v)))];
  const directives: [string, string[]][] = [
    ["default-src", ["'self'"]],
    ["script-src", ["'self'", "'unsafe-inline'", ...(development ? ["'unsafe-eval'"] : [])]],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    // Leaflet usa data: para sus iconos, las vistas previas de fotos usan blob:, las fotos vienen del almacenamiento y el mapa de OpenStreetMap.
    ["img-src", unique(["'self'", "data:", "blob:", storage, "https://tile.openstreetmap.org", "https://*.tile.openstreetmap.org"])],
    ["font-src", ["'self'", "data:"]],
    ["connect-src", unique(["'self'", api, storage, ...(development ? ["ws:", "wss:"] : [])])],
    ["frame-src", ["'none'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];
  return directives.map(([name, values]) => `${name} ${values.join(" ")}`).join("; ");
}

export type HeaderEntry = { key: string; value: string };

export function securityHeaders(env: Record<string, string | undefined>, development: boolean): HeaderEntry[] {
  return [
    { key: "Content-Security-Policy", value: buildContentSecurityPolicy({ ...resolveOrigins(env), development }) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ];
}
