import type { PropertyType, RepairSymptom } from "@/lib/api/types";

/** Los síntomas y los tipos de inmueble de una reparación, con el texto que ve el cliente. */
export const SYMPTOMS: { value: RepairSymptom; label: string }[] = [
  { value: "NoRing", label: "No suena al tocar el timbre" },
  { value: "NoAudio", label: "No se escucha o se oye mal" },
  { value: "DoesNotOpen", label: "No abre la puerta" },
  { value: "NoImage", label: "No se ve la imagen" },
  { value: "Other", label: "Otro problema" },
];

export const PROPERTIES: { value: PropertyType; label: string }[] = [
  { value: "House", label: "Casa" },
  { value: "Apartment", label: "Apartamento" },
  { value: "Building", label: "Edificio" },
];
