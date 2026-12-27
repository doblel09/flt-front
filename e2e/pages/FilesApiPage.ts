import type { APIRequestContext, APIResponse } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

/** Un PNG de 1×1 píxel. */
export const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

/**
 * Los archivos por la API (011). El selector de fotos se aloja en el formulario de 012; hasta entonces el recorrido
 * de E2E-18 se hace contra la API, con el mismo orden que seguirá la pantalla: subir, abrir el enlace temporal, esperar a que venza.
 */
export class FilesApiPage {
  /** @param request con sesión (el contexto del navegador) o sin ella (un contexto nuevo). */
  constructor(private readonly request: APIRequestContext) {}

  upload(content: Buffer, name: string, mimeType: string): Promise<APIResponse> {
    return this.request.post(`${API_URL}/v1/files`, { multipart: { file: { name, mimeType, buffer: content } } });
  }

  /** Pide el archivo sin seguir la redirección: se ve el enlace temporal tal cual lo entrega la API. */
  open(id: string): Promise<APIResponse> {
    return this.request.get(`${API_URL}/v1/files/${id}`, { maxRedirects: 0 });
  }

  /** Abre el enlace temporal directamente en el almacenamiento. */
  openTemporary(url: string): Promise<APIResponse> {
    return this.request.get(url, { maxRedirects: 0 });
  }
}
