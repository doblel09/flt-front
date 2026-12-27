import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { BankAccountDto, BrandDto, BusinessProfileDto, RatesDto, Role } from "@/lib/api/types";
import { SessionContext } from "@/lib/auth/SessionProvider";
import { SettingsView } from "./SettingsView";

const api = vi.hoisted(() => ({
  getRates: vi.fn(),
  updateRates: vi.fn(),
  getBrands: vi.fn(),
  createBrand: vi.fn(),
  updateBrand: vi.fn(),
  getBusinessProfile: vi.fn(),
  updateBusinessProfile: vi.fn(),
  getBankAccounts: vi.fn(),
  createBankAccount: vi.fn(),
  updateBankAccount: vi.fn(),
}));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

// El mapa real (Leaflet) necesita un navegador de verdad: aquí un doble con un botón que «mueve» el mapa.
vi.mock("./StartPointMap", () => ({
  StartPointMap: ({ latitude, longitude, onChange }: { latitude: number | null; longitude: number | null; onChange: (a: number, b: number) => void }) => (
    <div data-testid="tarifas-mapa">
      <span data-testid="tarifas-mapa-actual">{latitude === null ? "sin punto" : `${latitude},${longitude}`}</span>
      <button type="button" data-testid="tarifas-mapa-mover" onClick={() => onChange(18.5, -69.8)}>
        mover
      </button>
    </div>
  ),
}));

const RATES: RatesDto = { baseFee: 1000, perKmFee: 50, coverageKm: 15, bufferMinutes: 15, startLatitude: 18.4861, startLongitude: -69.9312, hasStartPoint: true };
const NO_POINT: RatesDto = { ...RATES, startLatitude: null, startLongitude: null, hasStartPoint: false };
const BRANDS: BrandDto[] = [
  { id: "b1", name: "Kocom", isActive: true },
  { id: "b2", name: "Golmar", isActive: true },
  { id: "b3", name: "Commax", isActive: true },
  { id: "b4", name: "Aiphone", isActive: false },
];
const BUSINESS: BusinessProfileDto = { name: "FLT Technologies", email: null, phone: "809-555-0100", whatsApp: null, invoiceAddress: null };
const ACCOUNTS: BankAccountDto[] = [{ id: "c1", bank: "Banco Popular", number: "123456789", holder: "FLT SRL", isActive: true }];

function renderAs(role: Role) {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <SettingsView />
    </SessionContext.Provider>,
  );
}

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  api.getRates.mockResolvedValue(RATES);
  api.getBrands.mockResolvedValue(BRANDS);
  api.getBusinessProfile.mockResolvedValue(BUSINESS);
  api.getBankAccounts.mockResolvedValue(ACCOUNTS);
  api.updateRates.mockImplementation(async (body) => ({ ...body, hasStartPoint: body.startLatitude !== null }));
  api.updateBusinessProfile.mockImplementation(async (body) => body);
});
afterEach(() => vi.restoreAllMocks());

const ready = () => screen.findByTestId("tarifas-seccion");

describe("SettingsView — what each role sees", () => {
  it("the administrator sees business data, rates, brands and bank accounts", async () => {
    renderAs("Administrator");
    await ready();

    for (const id of ["negocio-seccion", "tarifas-seccion", "marcas-seccion", "cuentas-seccion"]) expect(screen.getByTestId(id)).toBeInTheDocument();
    expect(screen.getByTestId("ajustes-guardar")).toHaveTextContent("Guardar cambios");
  });

  it("the technician sees only rates and brands and never asks for the rest", async () => {
    renderAs("Technician");
    await ready();

    expect(screen.getByTestId("marcas-seccion")).toBeInTheDocument();
    expect(screen.queryByTestId("negocio-seccion")).not.toBeInTheDocument();
    expect(screen.queryByTestId("cuentas-seccion")).not.toBeInTheDocument();
    expect(api.getBusinessProfile).not.toHaveBeenCalled();
    expect(api.getBankAccounts).not.toHaveBeenCalled();
  });

  it("shows «cargando» first and an error with «Reintentar» when the API fails", async () => {
    api.getRates.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo."));
    renderAs("Technician");

    expect(screen.getByTestId("ajustes-cargando")).toBeInTheDocument();
    expect(await screen.findByTestId("ajustes-error")).toHaveTextContent("No hay conexión con el servicio");
    expect(screen.queryByTestId("tarifas-seccion")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("ajustes-reintentar"));
    expect(await ready()).toBeInTheDocument();
  });
});

describe("SettingsView — visits and rates", () => {
  it("shows the saved rates and point", async () => {
    renderAs("Technician");
    await ready();

    expect(screen.getByTestId("tarifas-base")).toHaveValue(1000);
    expect(screen.getByTestId("tarifas-km")).toHaveValue(50);
    expect(screen.getByTestId("tarifas-cobertura")).toHaveValue(15);
    expect(screen.getByTestId("tarifas-margen")).toHaveValue(15);
    expect(screen.getByTestId("tarifas-mapa-actual")).toHaveTextContent("18.4861,-69.9312");
    expect(screen.queryByTestId("tarifas-sin-punto")).not.toBeInTheDocument();
  });

  it("warns that no visits are offered while there is no start point", async () => {
    api.getRates.mockResolvedValue(NO_POINT);
    renderAs("Technician");
    await ready();

    expect(screen.getByTestId("tarifas-sin-punto")).toHaveTextContent("no se ofrecen visitas");
  });

  it("moving the map sets the point and sends everything on «Guardar cambios»", async () => {
    api.getRates.mockResolvedValue(NO_POINT);
    renderAs("Technician");
    await ready();

    await userEvent.click(screen.getByTestId("tarifas-mapa-mover"));
    await userEvent.clear(screen.getByTestId("tarifas-km"));
    await userEvent.type(screen.getByTestId("tarifas-km"), "65.5");
    await userEvent.click(screen.getByTestId("ajustes-guardar"));

    expect(api.updateRates).toHaveBeenCalledWith({ baseFee: 1000, perKmFee: 65.5, coverageKm: 15, bufferMinutes: 15, startLatitude: 18.5, startLongitude: -69.8 });
    expect(await screen.findByTestId("ajustes-guardado")).toHaveTextContent("Cambios guardados");
    expect(screen.queryByTestId("tarifas-sin-punto")).not.toBeInTheDocument();
  });

  it("does not call the API with an empty or negative number and says which one", async () => {
    renderAs("Technician");
    await ready();

    await userEvent.clear(screen.getByTestId("tarifas-base"));
    await userEvent.clear(screen.getByTestId("tarifas-km"));
    await userEvent.type(screen.getByTestId("tarifas-km"), "-5");
    await userEvent.click(screen.getByTestId("ajustes-guardar"));

    expect(api.updateRates).not.toHaveBeenCalled();
    expect(screen.getByTestId("tarifas-base-error")).toBeInTheDocument();
    expect(screen.getByTestId("tarifas-km-error")).toBeInTheDocument();
  });

  it("when the API rejects the rates it shows its message, marks the field and keeps what was typed", async () => {
    api.updateRates.mockRejectedValue(new ApiError("TARIFA_INVALIDA", "Revisa las tarifas y el punto de partida.", undefined, { fields: ["coverageKm"] }));
    renderAs("Technician");
    await ready();

    await userEvent.clear(screen.getByTestId("tarifas-cobertura"));
    await userEvent.type(screen.getByTestId("tarifas-cobertura"), "9999");
    await userEvent.click(screen.getByTestId("ajustes-guardar"));

    expect(await screen.findByTestId("ajustes-error-guardar")).toHaveTextContent("Revisa las tarifas");
    expect(screen.getByTestId("tarifas-cobertura-error")).toBeInTheDocument();
    expect(screen.getByTestId("tarifas-cobertura")).toHaveValue(9999);
    expect(screen.queryByTestId("ajustes-guardado")).not.toBeInTheDocument();
  });
});

describe("SettingsView — brands", () => {
  it("lists the active brands, hides the inactive ones and closes with the note about «Otra»", async () => {
    renderAs("Technician");
    await ready();

    const list = screen.getByTestId("marcas-lista");
    expect(within(list).getByTestId("marcas-item-b1")).toHaveTextContent("Kocom");
    expect(within(list).getByTestId("marcas-item-b2")).toHaveTextContent("Golmar");
    expect(within(list).getByTestId("marcas-item-b3")).toHaveTextContent("Commax");
    expect(within(list).queryByTestId("marcas-item-b4")).not.toBeInTheDocument();
    expect(screen.getByTestId("marcas-seccion")).toHaveTextContent("Otra");
  });

  it("removing a brand turns it off at once", async () => {
    api.updateBrand.mockResolvedValue({ id: "b1", name: "Kocom", isActive: false });
    renderAs("Technician");
    await ready();

    await userEvent.click(screen.getByTestId("marcas-quitar-b1"));

    expect(api.updateBrand).toHaveBeenCalledWith("b1", "Kocom", false);
    expect(screen.queryByTestId("marcas-item-b1")).not.toBeInTheDocument();
  });

  it("adding a brand creates it and clears the box", async () => {
    api.createBrand.mockResolvedValue({ id: "b9", name: "Door Bird", isActive: true });
    renderAs("Technician");
    await ready();

    await userEvent.type(screen.getByTestId("marcas-nombre"), "  Door Bird ");
    await userEvent.click(screen.getByTestId("marcas-agregar"));

    expect(api.createBrand).toHaveBeenCalledWith("Door Bird");
    expect(await screen.findByTestId("marcas-item-b9")).toHaveTextContent("Door Bird");
    expect(screen.getByTestId("marcas-nombre")).toHaveValue("");
  });

  it("adding a brand that was removed before turns that one back on instead of failing", async () => {
    api.updateBrand.mockResolvedValue({ id: "b4", name: "Aiphone", isActive: true });
    renderAs("Technician");
    await ready();

    await userEvent.type(screen.getByTestId("marcas-nombre"), "aiphone");
    await userEvent.click(screen.getByTestId("marcas-agregar"));

    expect(api.createBrand).not.toHaveBeenCalled();
    expect(api.updateBrand).toHaveBeenCalledWith("b4", "Aiphone", true);
    expect(await screen.findByTestId("marcas-item-b4")).toBeInTheDocument();
  });

  it("an empty name asks for it without calling the API, and an API refusal shows its message", async () => {
    api.createBrand.mockRejectedValue(new ApiError("MARCA_RESERVADA", "«Otra» ya aparece siempre al final de la lista. Usa otro nombre."));
    renderAs("Technician");
    await ready();

    await userEvent.click(screen.getByTestId("marcas-agregar"));
    expect(api.createBrand).not.toHaveBeenCalled();
    expect(screen.getByTestId("marcas-error")).toHaveTextContent("Escribe el nombre");

    await userEvent.type(screen.getByTestId("marcas-nombre"), "Otra");
    await userEvent.click(screen.getByTestId("marcas-agregar"));
    expect(await screen.findByTestId("marcas-error")).toHaveTextContent("Otra");
    expect(screen.getByTestId("marcas-nombre")).toHaveValue("Otra");
  });
});

describe("SettingsView — business data and accounts (administrator)", () => {
  it("shows the business data and sends it with the rest on «Guardar cambios»", async () => {
    renderAs("Administrator");
    await ready();
    expect(screen.getByTestId("negocio-nombre")).toHaveValue("FLT Technologies");
    expect(screen.getByTestId("negocio-telefono")).toHaveValue("809-555-0100");

    await userEvent.type(screen.getByTestId("negocio-correo"), "ventas@flt.example");
    await userEvent.type(screen.getByTestId("negocio-direccion"), "Calle 1");
    await userEvent.click(screen.getByTestId("ajustes-guardar"));

    expect(api.updateBusinessProfile).toHaveBeenCalledWith({
      name: "FLT Technologies",
      email: "ventas@flt.example",
      phone: "809-555-0100",
      whatsApp: null,
      invoiceAddress: "Calle 1",
    });
    expect(api.updateRates).toHaveBeenCalled();
    expect(await screen.findByTestId("ajustes-guardado")).toBeInTheDocument();
  });

  it("an API refusal on a business field marks it and keeps what was typed", async () => {
    api.updateBusinessProfile.mockRejectedValue(new ApiError("NEGOCIO_INVALIDO", "Revisa los datos del negocio.", undefined, { fields: ["email"] }));
    renderAs("Administrator");
    await ready();

    await userEvent.type(screen.getByTestId("negocio-correo"), "no-es-correo");
    await userEvent.click(screen.getByTestId("ajustes-guardar"));

    expect(await screen.findByTestId("negocio-correo-error")).toBeInTheDocument();
    expect(screen.getByTestId("negocio-correo")).toHaveValue("no-es-correo");
    expect(screen.getByTestId("ajustes-error-guardar")).toHaveTextContent("Revisa los datos del negocio");
  });

  it("lists the saved accounts and a new row is created on save", async () => {
    api.createBankAccount.mockResolvedValue({ id: "c2", bank: "Banreservas", number: "987", holder: "FLT SRL", isActive: true });
    renderAs("Administrator");
    await ready();
    expect(screen.getByTestId("cuentas-banco-c1")).toHaveValue("Banco Popular");

    await userEvent.click(screen.getByTestId("cuentas-agregar"));
    await userEvent.type(screen.getByTestId("cuentas-banco-nueva-1"), "Banreservas");
    await userEvent.type(screen.getByTestId("cuentas-numero-nueva-1"), "987");
    await userEvent.type(screen.getByTestId("cuentas-titular-nueva-1"), "FLT SRL");
    await userEvent.click(screen.getByTestId("ajustes-guardar"));

    expect(api.createBankAccount).toHaveBeenCalledWith({ bank: "Banreservas", number: "987", holder: "FLT SRL" });
    expect(api.updateBankAccount).not.toHaveBeenCalled(); // c1 no cambió
    expect(await screen.findByTestId("cuentas-banco-c2")).toHaveValue("Banreservas");
  });

  it("a changed account is updated and a removed one is turned off on save", async () => {
    api.updateBankAccount.mockImplementation(async (id, body) => ({ id, ...body }));
    renderAs("Administrator");
    await ready();

    await userEvent.clear(screen.getByTestId("cuentas-titular-c1"));
    await userEvent.type(screen.getByTestId("cuentas-titular-c1"), "FLT Technologies SRL");
    await userEvent.click(screen.getByTestId("ajustes-guardar"));
    expect(api.updateBankAccount).toHaveBeenLastCalledWith("c1", { bank: "Banco Popular", number: "123456789", holder: "FLT Technologies SRL", isActive: true });
    await screen.findByTestId("ajustes-guardado");

    await userEvent.click(screen.getByTestId("cuentas-quitar-c1"));
    await userEvent.click(screen.getByTestId("ajustes-guardar"));
    expect(api.updateBankAccount).toHaveBeenLastCalledWith("c1", { bank: "Banco Popular", number: "123456789", holder: "FLT Technologies SRL", isActive: false });
    await userEvent.click(await screen.findByTestId("ajustes-guardado").then(() => screen.getByTestId("cuentas-seccion")));
    expect(screen.queryByTestId("cuentas-banco-c1")).not.toBeInTheDocument();
  });

  it("removing a row that was never saved just drops it", async () => {
    renderAs("Administrator");
    await ready();

    await userEvent.click(screen.getByTestId("cuentas-agregar"));
    await userEvent.click(screen.getByTestId("cuentas-quitar-nueva-1"));
    await userEvent.click(screen.getByTestId("ajustes-guardar"));

    expect(screen.queryByTestId("cuentas-banco-nueva-1")).not.toBeInTheDocument();
    expect(api.createBankAccount).not.toHaveBeenCalled();
  });

  it("a half-empty new account asks to complete it without calling the API", async () => {
    renderAs("Administrator");
    await ready();

    await userEvent.click(screen.getByTestId("cuentas-agregar"));
    await userEvent.type(screen.getByTestId("cuentas-banco-nueva-1"), "Banreservas");
    await userEvent.click(screen.getByTestId("ajustes-guardar"));

    expect(api.createBankAccount).not.toHaveBeenCalled();
    expect(screen.getByTestId("cuentas-numero-nueva-1-error")).toBeInTheDocument();
    expect(screen.getByTestId("cuentas-titular-nueva-1-error")).toBeInTheDocument();
  });
});

describe("SettingsView — saving", () => {
  it("disables the button while it saves so nothing is sent twice", async () => {
    api.updateRates.mockReturnValue(new Promise(() => {}));
    renderAs("Technician");
    await ready();

    await userEvent.click(screen.getByTestId("ajustes-guardar"));

    expect(screen.getByTestId("ajustes-guardar")).toBeDisabled();
  });

  it("a 429 shows the wait and keeps every typed value", async () => {
    api.updateRates.mockRejectedValue(new ApiError("DEMASIADAS_SOLICITUDES", "Hiciste muchas solicitudes. Espera 30 segundos e intenta de nuevo.", 30));
    renderAs("Technician");
    await ready();
    await userEvent.clear(screen.getByTestId("tarifas-km"));
    await userEvent.type(screen.getByTestId("tarifas-km"), "77");

    await userEvent.click(screen.getByTestId("ajustes-guardar"));

    expect(await screen.findByTestId("ajustes-error-guardar")).toHaveTextContent("Espera 30 segundos");
    expect(screen.getByTestId("tarifas-km")).toHaveValue(77);
    expect(screen.getByTestId("ajustes-guardar")).toBeEnabled();
  });
});
