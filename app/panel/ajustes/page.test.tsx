import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SettingsPage from "./page";
import { SessionContext } from "@/lib/auth/SessionProvider";
import type { Role } from "@/lib/api/types";

const api = vi.hoisted(() => ({
  getUsers: vi.fn(),
  getRates: vi.fn(),
  getBrands: vi.fn(),
  getBusinessProfile: vi.fn(),
  getBankAccounts: vi.fn(),
}));
vi.mock("@/lib/api/client", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api/client")>()), ...api }));
vi.mock("@/components/settings/StartPointMap", () => ({ StartPointMap: () => <div data-testid="tarifas-mapa" /> }));

function renderAs(role: Role) {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <SettingsPage />
    </SessionContext.Provider>,
  );
}

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  api.getUsers.mockResolvedValue([{ id: "a1", name: "Rosa", email: "r@flt.example", role: "Administrator", isActive: true, isCurrent: true }]);
  api.getRates.mockResolvedValue({ baseFee: 0, perKmFee: 0, coverageKm: 15, bufferMinutes: 15, startLatitude: null, startLongitude: null, hasStartPoint: false });
  api.getBrands.mockResolvedValue([]);
  api.getBusinessProfile.mockResolvedValue({ name: "FLT Technologies", email: null, phone: null, whatsApp: null, invoiceAddress: null });
  api.getBankAccounts.mockResolvedValue([]);
});

describe("/panel/ajustes", () => {
  it("shows the administrator every section, Usuarios included", async () => {
    renderAs("Administrator");

    expect(screen.getByTestId("ajustes-titulo")).toHaveTextContent("Ajustes");
    expect(await screen.findByTestId("negocio-seccion")).toBeInTheDocument();
    expect(screen.getByTestId("tarifas-seccion")).toBeInTheDocument();
    expect(screen.getByTestId("marcas-seccion")).toBeInTheDocument();
    expect(screen.getByTestId("cuentas-seccion")).toBeInTheDocument();
    expect(await screen.findByTestId("usuarios-tabla")).toBeInTheDocument();
  });

  it("shows the technician rates and brands, without Usuarios, business data or accounts, and never asks for them", async () => {
    renderAs("Technician");

    expect(await screen.findByTestId("tarifas-seccion")).toBeInTheDocument();
    expect(screen.getByTestId("marcas-seccion")).toBeInTheDocument();
    for (const id of ["negocio-seccion", "cuentas-seccion", "usuarios-seccion"]) expect(screen.queryByTestId(id)).not.toBeInTheDocument();
    expect(api.getUsers).not.toHaveBeenCalled();
    expect(api.getBusinessProfile).not.toHaveBeenCalled();
    expect(api.getBankAccounts).not.toHaveBeenCalled();
  });

  it("tells the salesperson they have no permission and never asks the API", () => {
    renderAs("Salesperson");

    expect(screen.getByTestId("panel-sin-permiso")).toBeInTheDocument();
    expect(screen.queryByTestId("ajustes-titulo")).not.toBeInTheDocument();
    expect(api.getRates).not.toHaveBeenCalled();
    expect(api.getUsers).not.toHaveBeenCalled();
  });
});
