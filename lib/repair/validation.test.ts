import { describe, expect, it } from "vitest";
import { contactErrors, equipmentErrors } from "./validation";

const equipment = { brand: "b1", otherBrand: "", symptoms: ["NoRing" as const], description: "", propertyType: "House" as const };
const contact = { name: "Ana Pérez", phone: "809 555 0100", email: "ana@correo.com", acceptedTerms: true };

describe("equipmentErrors", () => {
  it("accepts a complete step", () => expect(equipmentErrors(equipment)).toEqual({}));
  it("REP-01: asks for brand, symptom and property type", () => {
    expect(Object.keys(equipmentErrors({ ...equipment, brand: "", symptoms: [], propertyType: "" }))).toEqual(["brand", "symptoms", "propertyType"]);
  });
  it("REP-06: «Otra» needs the written brand", () => {
    expect(equipmentErrors({ ...equipment, brand: "other", otherBrand: " " }).otherBrand).toBeDefined();
    expect(equipmentErrors({ ...equipment, brand: "other", otherBrand: "Fermax" })).toEqual({});
  });
  it("REP-07: «Otro problema» needs a description", () => {
    expect(equipmentErrors({ ...equipment, symptoms: ["Other"], description: "  " }).description).toBeDefined();
    expect(equipmentErrors({ ...equipment, symptoms: ["Other"], description: "Se apaga" })).toEqual({});
  });
});

describe("contactErrors", () => {
  it("accepts a complete step", () => expect(contactErrors(contact)).toEqual({}));
  it("checks name, phone, email and terms", () => {
    expect(Object.keys(contactErrors({ name: "", phone: "555 0100", email: "ana@", acceptedTerms: false }))).toEqual(["name", "phone", "email", "acceptedTerms"]);
  });
  it("REP-08: the email is optional, but if written it must be valid", () => {
    expect(contactErrors({ ...contact, email: "" }).email).toBeUndefined();
    expect(contactErrors({ ...contact, email: "   " }).email).toBeUndefined();
    expect(contactErrors({ ...contact, email: "ana@correo" }).email).toBeDefined();
  });
  it("accepts a phone with country code or punctuation", () => {
    expect(contactErrors({ ...contact, phone: "+1 (829) 555-0100" }).phone).toBeUndefined();
    expect(contactErrors({ ...contact, phone: "212 555 0100" }).phone).toBeDefined();
  });
});
