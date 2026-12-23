import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { ServiceStatus } from "./ServiceStatus";

const getHealth = vi.fn();
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  getHealth: () => getHealth(),
}));

afterEach(() => getHealth.mockReset());

describe("ServiceStatus", () => {
  it("shows loading while waiting for the API", () => {
    getHealth.mockReturnValue(new Promise(() => {}));
    render(<ServiceStatus />);
    expect(screen.getByTestId("estado-cargando")).toBeInTheDocument();
  });

  it("shows the service as available with the Santo Domingo time", async () => {
    getHealth.mockResolvedValue({ status: "ok", santoDomingoTime: "2026-03-10T11:00:00-04:00" });
    render(<ServiceStatus />);
    expect(await screen.findByTestId("estado-ok")).toHaveTextContent("El servicio está disponible");
    expect(screen.getByTestId("estado-hora")).toHaveTextContent("11:00");
  });

  it("shows the API's message on failure and allows retrying", async () => {
    getHealth.mockRejectedValueOnce(new ApiError("BASE_DATOS_NO_DISPONIBLE", "El servicio no está disponible por ahora."));
    render(<ServiceStatus />);
    expect(await screen.findByTestId("estado-error")).toHaveTextContent("El servicio no está disponible por ahora.");

    getHealth.mockResolvedValueOnce({ status: "ok", santoDomingoTime: "2026-03-10T11:00:00-04:00" });
    await userEvent.click(screen.getByTestId("estado-reintentar"));
    expect(await screen.findByTestId("estado-ok")).toBeInTheDocument();
  });
});
