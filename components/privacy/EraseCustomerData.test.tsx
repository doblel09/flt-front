import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { EraseCustomerData } from "./EraseCustomerData";

const api = vi.hoisted(() => ({ eraseCustomerData: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

beforeEach(() => {
  api.eraseCustomerData.mockReset();
});

describe("EraseCustomerData", () => {
  it("an order whose data was erased shows the date and no button", () => {
    render(<EraseCustomerData orderId="o1" canErase erasedAt="2026-12-23T19:05:00Z" onErased={() => {}} />);

    expect(screen.getByTestId("borrado-fecha")).toHaveTextContent("Datos borrados el Miércoles 23, 3:05 p. m.");
    expect(screen.queryByTestId("borrado-abrir")).not.toBeInTheDocument();
  });

  it("a role that cannot erase sees nothing, or only the date once erased", () => {
    const { rerender } = render(<EraseCustomerData orderId="o1" canErase={false} erasedAt={null} onErased={() => {}} />);
    expect(screen.queryByTestId("borrado-abrir")).not.toBeInTheDocument();
    expect(screen.queryByTestId("borrado-fecha")).not.toBeInTheDocument();

    rerender(<EraseCustomerData orderId="o1" canErase={false} erasedAt="2026-12-23T19:05:00Z" onErased={() => {}} />);
    expect(screen.getByTestId("borrado-fecha")).toBeInTheDocument();
  });

  it("offers the button first and asks for confirmation before deleting", async () => {
    render(<EraseCustomerData orderId="o1" canErase erasedAt={null} onErased={() => {}} />);

    await userEvent.click(screen.getByTestId("borrado-abrir"));

    expect(screen.getByTestId("borrado-confirmar")).toBeDisabled();
    expect(api.eraseCustomerData).not.toHaveBeenCalled();
  });

  it("the delete button stays disabled until the identity box is checked", async () => {
    render(<EraseCustomerData orderId="o1" canErase erasedAt={null} onErased={() => {}} />);
    await userEvent.click(screen.getByTestId("borrado-abrir"));

    await userEvent.click(screen.getByTestId("borrado-identidad"));
    expect(screen.getByTestId("borrado-confirmar")).toBeEnabled();

    await userEvent.click(screen.getByTestId("borrado-identidad"));
    expect(screen.getByTestId("borrado-confirmar")).toBeDisabled();
  });

  it("deletes, shows the erased date and calls onErased", async () => {
    api.eraseCustomerData.mockResolvedValue({ ordersErased: 2, erasedAt: "2026-12-23T19:05:00Z" });
    const onErased = vi.fn();
    render(<EraseCustomerData orderId="o1" canErase erasedAt={null} onErased={onErased} />);
    await userEvent.click(screen.getByTestId("borrado-abrir"));
    await userEvent.click(screen.getByTestId("borrado-identidad"));
    await userEvent.click(screen.getByTestId("borrado-confirmar"));

    expect(await screen.findByTestId("borrado-fecha")).toHaveTextContent("Datos borrados el Miércoles 23, 3:05 p. m.");
    expect(api.eraseCustomerData).toHaveBeenCalledWith("o1");
    expect(onErased).toHaveBeenCalled();
    expect(screen.queryByTestId("borrado-abrir")).not.toBeInTheDocument();
  });

  it("shows loading while it deletes", async () => {
    let finish: (v: { ordersErased: number; erasedAt: string }) => void = () => {};
    api.eraseCustomerData.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    render(<EraseCustomerData orderId="o1" canErase erasedAt={null} onErased={() => {}} />);
    await userEvent.click(screen.getByTestId("borrado-abrir"));
    await userEvent.click(screen.getByTestId("borrado-identidad"));
    await userEvent.click(screen.getByTestId("borrado-confirmar"));

    await waitFor(() => expect(screen.getByTestId("borrado-confirmar")).toBeDisabled());
    expect(screen.getByTestId("borrado-volver")).toBeDisabled();
    finish({ ordersErased: 1, erasedAt: "2026-12-23T19:05:00Z" });
    expect(await screen.findByTestId("borrado-fecha")).toBeInTheDocument();
  });

  it("an open order answers 409: shows the notice and keeps the panel", async () => {
    api.eraseCustomerData.mockRejectedValue(new ApiError("ORDEN_ABIERTA", "No se puede borrar: el cliente tiene una orden abierta."));
    render(<EraseCustomerData orderId="o1" canErase erasedAt={null} onErased={() => {}} />);
    await userEvent.click(screen.getByTestId("borrado-abrir"));
    await userEvent.click(screen.getByTestId("borrado-identidad"));
    await userEvent.click(screen.getByTestId("borrado-confirmar"));

    expect(await screen.findByTestId("borrado-error")).toHaveTextContent("No se puede borrar: el cliente tiene una orden abierta.");
    expect(screen.queryByTestId("borrado-fecha")).not.toBeInTheDocument();
  });

  it("an unexpected error shows the generic message", async () => {
    api.eraseCustomerData.mockRejectedValue(new Error("boom"));
    render(<EraseCustomerData orderId="o1" canErase erasedAt={null} onErased={() => {}} />);
    await userEvent.click(screen.getByTestId("borrado-abrir"));
    await userEvent.click(screen.getByTestId("borrado-identidad"));
    await userEvent.click(screen.getByTestId("borrado-confirmar"));

    expect(await screen.findByTestId("borrado-error")).toHaveTextContent("Ocurrió un error inesperado. Intenta de nuevo.");
  });

  it("going back closes the panel", async () => {
    render(<EraseCustomerData orderId="o1" canErase erasedAt={null} onErased={() => {}} />);
    await userEvent.click(screen.getByTestId("borrado-abrir"));
    await userEvent.click(screen.getByTestId("borrado-volver"));

    expect(screen.queryByTestId("borrado-confirmar")).not.toBeInTheDocument();
    expect(screen.getByTestId("borrado-abrir")).toBeInTheDocument();
  });
});
