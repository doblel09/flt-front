import { apartmentError } from "./apartments";
import type { RepairDraft } from "./draft";

export type EquipmentErrors = Partial<Record<"brand" | "otherBrand" | "symptoms" | "description" | "propertyType" | "apartmentCount", string>>;

/** Paso 1 (REP-01, REP-06, REP-07): lo que falta antes de continuar. El servidor lo repite. */
export function equipmentErrors(d: Pick<RepairDraft, "brand" | "otherBrand" | "symptoms" | "description" | "propertyType"> & Partial<Pick<RepairDraft, "apartmentCount">>): EquipmentErrors {
  const errors: EquipmentErrors = {};
  if (d.brand === "") errors.brand = "Elige la marca de tu equipo.";
  if (d.brand === "other" && d.otherBrand.trim() === "") errors.otherBrand = "Escribe la marca.";
  if (d.symptoms.length === 0) errors.symptoms = "Marca al menos un síntoma.";
  if (d.symptoms.includes("Other") && d.description.trim() === "") errors.description = "Describe el problema.";
  if (d.propertyType === "") errors.propertyType = "Elige dónde está instalado.";
  if (d.propertyType === "Building") {
    const apartments = apartmentError(d.apartmentCount ?? "");
    if (apartments) errors.apartmentCount = apartments;
  }
  return errors;
}

export type ContactErrors = Partial<Record<"name" | "phone" | "email" | "acceptedTerms", string>>;

const PHONE = /^(?:1)?(809|829|849)\d{7}$/;

/** Paso 4: nombre, celular dominicano, términos y, solo si lo escribió, el correo (REP-08). */
export function contactErrors(d: Pick<RepairDraft, "name" | "phone" | "email" | "acceptedTerms">): ContactErrors {
  const errors: ContactErrors = {};
  if (d.name.trim() === "") errors.name = "Escribe tu nombre y apellido.";
  if (!PHONE.test(d.phone.replace(/\D/g, ""))) errors.phone = "Escribe un celular dominicano de 10 cifras, como 809 000 0000.";
  if (d.email.trim() !== "" && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(d.email.trim())) errors.email = "Escribe un correo válido, como nombre@correo.com.";
  if (!d.acceptedTerms) errors.acceptedTerms = "Para enviar tu solicitud, acepta los términos y el uso de tus datos.";
  return errors;
}
