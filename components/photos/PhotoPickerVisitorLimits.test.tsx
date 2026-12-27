import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { PhotoPicker } from "./PhotoPicker";

const api = vi.hoisted(() => ({ uploadPhoto: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const file = (name: string) => new File([new Uint8Array(1000)], name, { type: "image/jpeg" });

beforeEach(() => {
  api.uploadPhoto.mockReset();
  vi.stubGlobal("URL", { ...URL, createObjectURL: () => "blob:x", revokeObjectURL: () => {} });
});

// 028.9 (END-08): los dos topes de subida del visitante dan 429 con un mensaje aprobado; la pantalla muestra el de la API tal cual.
describe("PhotoPicker: topes de subida del visitante (END-08)", () => {
  it.each([
    ["SUBIDAS_DEMASIADAS", "Subiste muchas fotos en poco tiempo. Intenta de nuevo en un rato."],
    ["FOTOS_SIN_RECLAMAR_MAXIMAS", "Ya tienes 12 fotos sin usar. Termina tu solicitud o intenta más tarde."],
  ])("muestra el mensaje de %s bajo la foto, sin perder las demás ni el botón de reintentar", async (code, message) => {
    api.uploadPhoto.mockImplementation(async (f: File) => {
      if (f.name === "rechazada.jpg") throw new ApiError(code, message, 3600);
      return { id: `id-${f.name}`, fileName: f.name, contentType: "image/jpeg", size: 1, purpose: "CustomerPhoto" as const };
    });
    const onChange = vi.fn();
    render(<PhotoPicker onChange={onChange} />);

    await userEvent.upload(screen.getByTestId("fotos-input"), [file("buena.jpg"), file("rechazada.jpg")]);

    await waitFor(() => expect(screen.getByTestId("fotos-error-rechazada.jpg")).toHaveTextContent(message));
    expect(screen.getByTestId("fotos-error-rechazada.jpg")).toHaveAttribute("role", "alert");
    expect(screen.getByTestId("fotos-foto-rechazada.jpg")).toHaveAttribute("data-status", "failed");
    expect(screen.getByTestId("fotos-reintentar-rechazada.jpg")).toBeInTheDocument();
    expect(screen.getByTestId("fotos-foto-buena.jpg")).toHaveAttribute("data-status", "ready");
    expect(onChange).toHaveBeenLastCalledWith(["id-buena.jpg"]);
  });
});
