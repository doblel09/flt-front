import type { InvoiceStatus, InvoiceType } from "@/lib/api/types";

export const TYPE_LABEL: Record<InvoiceType, string> = { Repair: "Reparación", NewEquipment: "Equipos nuevos", Electronics: "Electrónicos" };

export const TYPE_WARRANTY_LABEL: Record<InvoiceType, string> = {
  Repair: "Incluir garantía de reparación",
  NewEquipment: "Incluir garantía de equipos nuevos",
  Electronics: "Incluir garantía de electrónicos",
};

export const STATUS_LABEL: Record<InvoiceStatus, string> = {
  Draft: "Borrador",
  Issued: "Emitida",
  PartiallyPaid: "Pago parcial",
  Paid: "Pagada",
  Voided: "Anulada",
};

export const STATUS_STYLE: Record<InvoiceStatus, string> = {
  Draft: "text-gris",
  Issued: "text-azul",
  PartiallyPaid: "text-ocre",
  Paid: "text-verde",
  Voided: "text-rojo",
};

const MONTHS_SHORT = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sep.", "oct.", "nov.", "dic."];

/** «23 dic.» en la hora de Santo Domingo (UTC-4), a partir de un instante en UTC. */
export function shortDate(isoUtc: string): string {
  const local = new Date(new Date(isoUtc).getTime() - 4 * 60 * 60 * 1000);
  return `${local.getUTCDate()} ${MONTHS_SHORT[local.getUTCMonth()]}`;
}

/** El mensaje de WhatsApp: número, total y saldo. Sin adjunto. */
export function whatsAppLink(phone: string, number: string, total: string, balance: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const national = digits.length === 10 ? `1${digits}` : digits;
  const text = `Hola, te escribimos de FLT Technologies. Tu factura ${number} es de ${total} y el saldo pendiente es de ${balance}.`;
  return `https://wa.me/${national}?text=${encodeURIComponent(text)}`;
}
