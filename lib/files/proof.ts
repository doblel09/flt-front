export const MAX_PROOF_BYTES = 10 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/** TIE-03: revisa el comprobante antes de enviarlo. Devuelve el problema en español, o null si sirve. El servidor lo repite por su contenido real. */
export function proofProblem(file: { name: string; type: string; size: number }): string | null {
  if (!ACCEPTED.includes(file.type)) return "Usa una imagen JPG, PNG o WebP, o un PDF.";
  if (file.size > MAX_PROOF_BYTES) return "Pesa más de 10 MB. Elige uno más liviano.";
  if (file.size === 0) return "El archivo está vacío.";
  return null;
}
