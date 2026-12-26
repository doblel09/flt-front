import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

type Symptom = "NoRing" | "NoAudio" | "DoesNotOpen" | "NoImage" | "Other";
type Property = "House" | "Apartment" | "Building";

/** Paso 1 de 4: ¿Qué le pasa a tu equipo? (/reparar). */
export class RepairEquipmentPage {
  readonly step: Locator;
  readonly brand: Locator;
  readonly otherBrand: Locator;
  readonly model: Locator;
  readonly description: Locator;
  readonly continueButton: Locator;
  readonly photosInput: Locator;
  readonly addPhoto: Locator;
  readonly photosLimit: Locator;
  /** «Cantidad de apartamentos» (028.7): solo con el inmueble Edificio. */
  readonly apartmentsField: Locator;
  readonly apartments: Locator;
  readonly apartmentsHelp: Locator;
  readonly apartmentsError: Locator;

  constructor(private readonly page: Page) {
    this.step = page.getByTestId("reparar-paso");
    this.brand = page.getByTestId("reparar-marca");
    this.otherBrand = page.getByTestId("reparar-otra-marca");
    this.model = page.getByTestId("reparar-modelo");
    this.description = page.getByTestId("reparar-descripcion");
    this.continueButton = page.getByTestId("reparar-continuar");
    this.photosInput = page.getByTestId("fotos-input");
    this.addPhoto = page.getByTestId("fotos-agregar");
    this.photosLimit = page.getByTestId("fotos-limite");
    this.apartmentsField = page.getByTestId("reparar-apartamentos-campo");
    this.apartments = page.getByTestId("reparar-apartamentos");
    this.apartmentsHelp = page.getByTestId("reparar-apartamentos-ayuda");
    this.apartmentsError = page.getByTestId("reparar-apartamentos-error");
  }

  async open() {
    await this.page.goto("/reparar");
    await expect(this.step).toContainText("Paso 1 de 4");
    await expect(this.brand).toBeEnabled();
  }

  fieldError(field: "marca" | "otra-marca" | "descripcion" | "sintomas" | "inmueble"): Locator {
    return this.page.getByTestId(`reparar-${field}-error`);
  }

  symptom(symptom: Symptom): Locator {
    return this.page.getByTestId(`reparar-sintoma-${symptom}`);
  }

  property(property: Property): Locator {
    return this.page.getByTestId(`reparar-inmueble-${property}`);
  }

  photo(name: string): Locator {
    return this.page.getByTestId(`fotos-foto-${name}`);
  }

  photoError(name: string): Locator {
    return this.page.getByTestId(`fotos-error-${name}`);
  }

  async chooseBrand(name: string) {
    await this.brand.selectOption({ label: name });
  }

  async fill(options: { brand: string; model?: string; symptoms: Symptom[]; property: Property }) {
    await this.chooseBrand(options.brand);
    if (options.model) await this.model.fill(options.model);
    for (const s of options.symptoms) await this.symptom(s).check();
    await this.property(options.property).check();
  }

  async addPhotos(files: { name: string; mimeType: string; buffer: Buffer }[]) {
    await this.photosInput.setInputFiles(files);
  }
}
