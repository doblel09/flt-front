import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { EMPTY_DRAFT, RepairDraftProvider } from "@/lib/repair/draft";
import type { RepairDraft } from "@/lib/repair/draft";
import { ConfirmStep } from "./ConfirmStep";

const api = vi.hoisted(() => ({ createRepair: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const quote = { status: "Covered" as const, distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null };

const FULL: RepairDraft = {
  ...EMPTY_DRAFT,
  brand: "b-kocom", brandName: "Kocom", model: "KS-100", symptoms: ["NoRing"], propertyType: "House", photos: [{ id: "p1", fileName: "a.jpg" }],
  location: { address: "Calle Duarte 12", city: "Santo Domingo Este", references: "Portón negro", latitude: 18.48, longitude: -69.83, quote },
  appointment: { hold: { id: "h1", date: "2026-12-23", start: "11:00", end: "12:00", expiresAt: "2026-12-22T15:10:00Z" }, quote },
};

const created = { id: "o1", number: "0001", status: "Pending", trackingCode: "abc", total: 1420, appointment: { id: "a1", date: "2026-12-23", start: "11:00", end: "12:00", status: "Pending" } };

function renderStep(draft: Partial<RepairDraft> = FULL) {
  window.sessionStorage.setItem("flt-repair-draft", JSON.stringify({ ...FULL, ...draft }));
  render(
    <RepairDraftProvider>
      <ConfirmStep />
    </RepairDraftProvider>,
  );
}

async function fill() {
  await userEvent.type(await screen.findByTestId("confirmar-nombre"), "Ana Pérez");
  await userEvent.type(screen.getByTestId("confirmar-celular"), "809 555 0100");
  await userEvent.type(screen.getByTestId("confirmar-correo"), "ana@correo.com");
}

beforeEach(() => {
  window.sessionStorage.clear();
  api.createRepair.mockReset();
  api.createRepair.mockResolvedValue(created);
});

describe("ConfirmStep", () => {
  it("summarizes the request with a «Cambiar» link for each part", async () => {
    renderStep();

    expect(await screen.findByTestId("confirmar-servicio")).toHaveTextContent("Evaluación de intercomunicador");
    expect(screen.getByTestId("confirmar-direccion")).toHaveTextContent("Calle Duarte 12, Santo Domingo Este");
    expect(screen.getByTestId("confirmar-cita")).toHaveTextContent("Miércoles 23, 11:00 a. m.");
    expect(screen.getByTestId("confirmar-total")).toHaveTextContent("RD$1,420");
    expect(screen.getByTestId("confirmar-servicio-cambiar")).toHaveAttribute("href", "/reparar");
    expect(screen.getByTestId("confirmar-direccion-cambiar")).toHaveAttribute("href", "/reparar/ubicacion");
    expect(screen.getByTestId("confirmar-cita-cambiar")).toHaveAttribute("href", "/reparar/cita");
    expect(screen.getByTestId("confirmar-pago-Cash")).toBeChecked();
  });

  it("says the fee is paid after the visit and is discounted if they go ahead with the repair", async () => {
    renderStep();
    expect(await screen.findByText("Pagas después de recibir la visita")).toBeInTheDocument();
    expect(screen.getByTestId("confirmar-descuento")).toHaveTextContent("Si decides proceder con la reparación luego de una cotización, este monto se descuenta.");
  });

  it("SEG-06: the terms box starts unchecked and has a link to how data is used", async () => {
    renderStep();
    expect(await screen.findByTestId("confirmar-terminos")).not.toBeChecked();
    expect(screen.getByTestId("confirmar-terminos-enlace")).toHaveAttribute("href", "/terminos");
  });

  it("SEG-06: sending without accepting the terms shows the error and does not send (E2E-04)", async () => {
    renderStep();
    await fill();

    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(screen.getByTestId("confirmar-terminos-error")).toBeInTheDocument();
    expect(api.createRepair).not.toHaveBeenCalled();
  });

  it("REP-01 and REP-08: asks for name and phone, but not for the email", async () => {
    renderStep();
    await userEvent.click(await screen.findByTestId("confirmar-terminos"));

    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(screen.getByTestId("confirmar-nombre-error")).toBeInTheDocument();
    expect(screen.getByTestId("confirmar-celular-error")).toBeInTheDocument();
    expect(screen.queryByTestId("confirmar-correo-error")).not.toBeInTheDocument();
    expect(api.createRepair).not.toHaveBeenCalled();
  });

  it("REP-08: the phone is «Celular con WhatsApp» and the email is optional, with the recommendation always visible", async () => {
    renderStep();

    expect(await screen.findByLabelText("Celular con WhatsApp")).toBe(screen.getByTestId("confirmar-celular"));
    expect(screen.getByLabelText("Correo (opcional)")).toBe(screen.getByTestId("confirmar-correo"));
    expect(screen.getByTestId("confirmar-correo-ayuda")).toHaveTextContent("Recomendado: te avisamos por aquí de cada cambio de tu orden. Si no lo pones, te escribimos por WhatsApp.");
    expect(screen.getByTestId("confirmar-correo")).not.toBeRequired();
  });

  it("REP-08: without an email it sends without the field and no error, and shows the link with the WhatsApp note", async () => {
    renderStep();
    await userEvent.type(await screen.findByTestId("confirmar-nombre"), "Ana Pérez");
    await userEvent.type(screen.getByTestId("confirmar-celular"), "809-555-0100");
    await userEvent.click(screen.getByTestId("confirmar-terminos"));

    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    await waitFor(() => expect(screen.getByTestId("confirmar-orden")).toHaveTextContent("Orden 0001"));
    expect(screen.queryByTestId("confirmar-correo-error")).not.toBeInTheDocument();
    const body = api.createRepair.mock.calls[0][0] as Record<string, unknown>;
    expect(body).not.toHaveProperty("email");
    expect(body).toMatchObject({ name: "Ana Pérez", phone: "809-555-0100" });
    expect(screen.getByTestId("confirmar-listo-contacto")).toHaveTextContent("Te escribiremos por WhatsApp al número 809 555 0100.");
    expect(screen.getByTestId("confirmar-listo-enlace-url")).toHaveTextContent("/mi-orden/abc");
    expect(screen.getByTestId("confirmar-listo-ver-orden")).toHaveAttribute("href", "/mi-orden/abc");
  });

  it("REP-08: a badly written email shows its error and the recommendation stays visible, and nothing is sent", async () => {
    renderStep();
    await userEvent.type(await screen.findByTestId("confirmar-nombre"), "Ana Pérez");
    await userEvent.type(screen.getByTestId("confirmar-celular"), "809 555 0100");
    await userEvent.type(screen.getByTestId("confirmar-correo"), "ana@correo");
    await userEvent.click(screen.getByTestId("confirmar-terminos"));

    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(screen.getByTestId("confirmar-correo-error")).toHaveTextContent("Escribe un correo válido, como nombre@correo.com.");
    expect(screen.getByTestId("confirmar-correo-ayuda")).toBeInTheDocument();
    expect(screen.getByTestId("confirmar-correo")).toBeInvalid();
    expect(api.createRepair).not.toHaveBeenCalled();
  });

  it("sends everything the server needs and shows the order number", async () => {
    renderStep();
    await fill();
    await userEvent.click(screen.getByTestId("confirmar-pago-Transfer"));
    await userEvent.click(screen.getByTestId("confirmar-terminos"));

    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    await waitFor(() => expect(screen.getByTestId("confirmar-orden")).toHaveTextContent("Orden 0001"));
    expect(api.createRepair).toHaveBeenCalledWith({
      brandId: "b-kocom", otherBrand: null, model: "KS-100", symptoms: ["NoRing"], description: null, propertyType: "House",
      address: "Calle Duarte 12", city: "Santo Domingo Este", reference: "Portón negro", latitude: 18.48, longitude: -69.83, holdId: "h1",
      name: "Ana Pérez", phone: "809 555 0100", email: "ana@correo.com", paymentMethod: "Transfer", acceptedTerms: true, photoIds: ["p1"],
    });
    expect(window.sessionStorage.getItem("flt-repair-draft")).toBeNull(); // el borrador ya cumplió
    expect(screen.getByTestId("confirmar-listo-contacto")).toHaveTextContent("Te mandamos los detalles a ana@correo.com.");
    expect(screen.getByTestId("confirmar-listo-enlace")).toHaveTextContent("Guarda este enlace para ver tu orden");
    expect(screen.getByTestId("confirmar-listo-copiar")).toHaveTextContent("Copiar enlace");
  });

  it("sends «Otra» with the written brand and no brand id", async () => {
    renderStep({ brand: "other", otherBrand: "Fermax" });
    await fill();
    await userEvent.click(screen.getByTestId("confirmar-terminos"));

    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    await waitFor(() => expect(api.createRepair).toHaveBeenCalled());
    expect(api.createRepair.mock.calls[0][0]).toMatchObject({ brandId: null, otherBrand: "Fermax" });
  });

  it("TAR-06: without a measured distance there is no hour or total, and it still sends", async () => {
    renderStep({ appointment: { hold: null, quote: { ...quote, status: "Unavailable", total: 0 } } });
    await fill();
    await userEvent.click(screen.getByTestId("confirmar-terminos"));

    expect(screen.getByTestId("confirmar-cita")).toHaveTextContent("Te escribiremos para coordinar la visita");
    expect(screen.getByTestId("confirmar-total")).toHaveTextContent("Lo confirmamos contigo");
    api.createRepair.mockResolvedValue({ ...created, total: null, appointment: null });
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    await waitFor(() => expect(screen.getByTestId("confirmar-listo")).toHaveTextContent("Te escribiremos para coordinar la visita"));
    expect(api.createRepair.mock.calls[0][0]).toMatchObject({ holdId: null });
  });

  it("CIT-05: if the hour was taken, says so, keeps what was typed and links to the hour step", async () => {
    api.createRepair.mockRejectedValue(new ApiError("HORA_NO_DISPONIBLE", "Esa hora ya no está disponible."));
    renderStep();
    await fill();
    await userEvent.click(screen.getByTestId("confirmar-terminos"));

    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(await screen.findByTestId("confirmar-error")).toHaveTextContent("Esa hora ya no está disponible");
    expect(screen.getByTestId("confirmar-corregir")).toHaveAttribute("href", "/reparar/cita");
    expect(screen.getByTestId("confirmar-nombre")).toHaveValue("Ana Pérez");
    expect(screen.getByTestId("confirmar-terminos")).toBeChecked();
  });

  it("when the server flags a field from another step, links to that step", async () => {
    api.createRepair.mockRejectedValue(new ApiError("SOLICITUD_INVALIDA", "Revisa los campos marcados.", undefined, { fields: ["city"] }));
    renderStep();
    await fill();
    await userEvent.click(screen.getByTestId("confirmar-terminos"));

    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(await screen.findByTestId("confirmar-error")).toHaveTextContent("la ciudad");
    expect(screen.getByTestId("confirmar-corregir")).toHaveAttribute("href", "/reparar/ubicacion");
  });

  it("ARC-05 and others: a generic failure keeps the form and allows trying again", async () => {
    api.createRepair.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio.")).mockResolvedValue(created);
    renderStep();
    await fill();
    await userEvent.click(screen.getByTestId("confirmar-terminos"));

    await userEvent.click(screen.getByTestId("confirmar-enviar"));
    expect(await screen.findByTestId("confirmar-error")).toHaveTextContent("No hay conexión");
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    await waitFor(() => expect(screen.getByTestId("confirmar-orden")).toBeInTheDocument());
    expect(api.createRepair).toHaveBeenCalledTimes(2);
  });

  it("without the previous steps it sends the person back to the start", async () => {
    renderStep({ location: null });
    expect(await screen.findByTestId("confirmar-incompleto")).toBeInTheDocument();
  });
});
