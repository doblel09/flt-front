import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/cliente";
import { EstadoServicio } from "./EstadoServicio";

const obtenerSalud = vi.fn();
vi.mock("@/lib/api/cliente", async (original) => ({
  ...(await original<typeof import("@/lib/api/cliente")>()),
  obtenerSalud: () => obtenerSalud(),
}));

afterEach(() => obtenerSalud.mockReset());

describe("EstadoServicio", () => {
  it("muestra cargando mientras espera a la API", () => {
    obtenerSalud.mockReturnValue(new Promise(() => {}));
    render(<EstadoServicio />);
    expect(screen.getByTestId("estado-cargando")).toBeInTheDocument();
  });

  it("muestra el servicio disponible con la hora de Santo Domingo", async () => {
    obtenerSalud.mockResolvedValue({ estado: "ok", horaSantoDomingo: "2026-03-10T11:00:00-04:00" });
    render(<EstadoServicio />);
    expect(await screen.findByTestId("estado-ok")).toHaveTextContent("El servicio está disponible");
    expect(screen.getByTestId("estado-hora")).toHaveTextContent("11:00");
  });

  it("muestra el mensaje de la API si falla y permite reintentar", async () => {
    obtenerSalud.mockRejectedValueOnce(new ApiError("BASE_DATOS_NO_DISPONIBLE", "El servicio no está disponible por ahora."));
    render(<EstadoServicio />);
    expect(await screen.findByTestId("estado-error")).toHaveTextContent("El servicio no está disponible por ahora.");

    obtenerSalud.mockResolvedValueOnce({ estado: "ok", horaSantoDomingo: "2026-03-10T11:00:00-04:00" });
    await userEvent.click(screen.getByTestId("estado-reintentar"));
    expect(await screen.findByTestId("estado-ok")).toBeInTheDocument();
  });
});
