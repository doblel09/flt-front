import { createHmac } from "node:crypto";

// Códigos TOTP (RFC 6238, SHA-1, 6 dígitos, 30 s) con node:crypto: sin dependencias.
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function decodeBase32(text: string): Buffer {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of text.replace(/[\s=-]/g, "").toUpperCase()) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) throw new Error("La clave no es Base32.");
    buffer = (buffer << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((buffer >> (bits - 8)) & 0xff);
      bits -= 8;
      buffer &= (1 << bits) - 1;
    }
  }
  return Buffer.from(bytes);
}

export const stepAt = (milliseconds: number) => Math.floor(milliseconds / 1000 / 30);

export const currentStep = () => stepAt(Date.now());

export function codeForStep(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac("sha1", decodeBase32(secret)).update(counter).digest();
  const offset = hash[hash.length - 1] & 0x0f;
  const binary = ((hash[offset] & 0x7f) << 24) | (hash[offset + 1] << 16) | (hash[offset + 2] << 8) | hash[offset + 3];
  return (binary % 1_000_000).toString().padStart(6, "0");
}

/** Un código de seis dígitos que no es válido en ningún intervalo cercano (por si la ventana es ancha). */
export function codeOutsideWindow(secret: string, window = 70): string {
  const now = currentStep();
  const valid = new Set<string>();
  for (let offset = -window; offset <= window; offset++) valid.add(codeForStep(secret, now + offset));
  for (let n = 0; n < 1_000_000; n++) {
    const candidate = n.toString().padStart(6, "0");
    if (!valid.has(candidate)) return candidate;
  }
  throw new Error("No se encontró un código inválido.");
}
