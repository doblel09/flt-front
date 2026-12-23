import type { ErrorDto, HealthDto } from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5080";

export class ApiError extends Error {
  readonly name = "ApiError";

  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { headers: { Accept: "application/json" }, cache: "no-store" });
  } catch {
    throw new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo.");
  }

  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as Partial<ErrorDto> | null;
    throw new ApiError(error?.code ?? "ERROR_DESCONOCIDO", error?.message ?? "Ocurrió un error inesperado. Intenta de nuevo.");
  }
  return (await response.json()) as T;
}

export const getHealth = () => request<HealthDto>("/v1/salud");
