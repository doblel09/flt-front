import type { OrderStatus, PropertyType, RepairSymptom } from "@/lib/api/types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  Pending: "Pendiente",
  Confirmed: "Confirmada",
  EnRoute: "En camino",
  Installed: "Instalada",
  Evaluated: "Evaluada",
  Closed: "Cerrada",
  Cancelled: "Cancelada",
};

export const SYMPTOM_LABEL: Record<RepairSymptom, string> = {
  NoRing: "No suena al tocar el timbre",
  NoAudio: "No se escucha o se oye mal",
  DoesNotOpen: "No abre la puerta",
  NoImage: "No se ve la imagen",
  Other: "Otro problema",
};

export const PROPERTY_LABEL: Record<PropertyType, string> = { House: "Casa", Apartment: "Apartamento", Building: "Edificio" };

export const STATUS_STYLE: Record<OrderStatus, string> = {
  Pending: "bg-[#FFF4DE] text-ocre",
  Confirmed: "bg-[#E3F4EB] text-verde",
  EnRoute: "bg-azul-claro text-azul",
  Installed: "bg-[#E3F4EB] text-verde",
  Evaluated: "bg-azul-claro text-azul",
  Closed: "bg-[#E3F4EB] text-verde",
  Cancelled: "bg-[#FBE9E7] text-rojo",
};

/** 026: una orden de tienda cerrada es una orden «Entregada». */
export const statusLabel = (status: OrderStatus, type?: string): string => (type === "Store" && status === "Closed" ? "Entregada" : STATUS_LABEL[status]);
