export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const HEIC = /\.(heic|heif)$/i;

/** IMG-01: revisa una foto antes de enviarla. Devuelve el problema en español, o null si sirve. El servidor lo repite por su contenido real. */
export function photoProblem(file: { name: string; type: string; size: number }): string | null {
  if (HEIC.test(file.name) || file.type === "image/heic" || file.type === "image/heif")
    return "Las fotos HEIC todavía no se aceptan. Conviértela a JPG o PNG.";
  if (!ACCEPTED.includes(file.type)) return "Usa una foto JPG, PNG o WebP.";
  if (file.size > MAX_PHOTO_BYTES) return "Pesa más de 10 MB. Elige una más liviana.";
  if (file.size === 0) return "La foto está vacía.";
  return null;
}
