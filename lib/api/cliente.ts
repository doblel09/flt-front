import type { ErrorDto, SaludDto } from "./tipos";

const URL_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5080";

export class ApiError extends Error {
  readonly name = "ApiError";

  constructor(
    readonly codigo: string,
    readonly mensaje: string,
  ) {
    super(mensaje);
  }
}

async function pedir<T>(ruta: string): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${URL_BASE}${ruta}`, { headers: { Accept: "application/json" }, cache: "no-store" });
  } catch {
    throw new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo.");
  }

  if (!respuesta.ok) {
    const error = (await respuesta.json().catch(() => null)) as Partial<ErrorDto> | null;
    throw new ApiError(error?.codigo ?? "ERROR_DESCONOCIDO", error?.mensaje ?? "Ocurrió un error inesperado. Intenta de nuevo.");
  }
  return (await respuesta.json()) as T;
}

export const obtenerSalud = () => pedir<SaludDto>("/v1/salud");
