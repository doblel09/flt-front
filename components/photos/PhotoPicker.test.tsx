import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { PhotoPicker } from "./PhotoPicker";

const api = vi.hoisted(() => ({ uploadPhoto: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const file = (name: string, type = "image/jpeg", size = 1000) => new File([new Uint8Array(size)], name, { type });
const uploaded = (id: string, name: string) => ({ id, fileName: name, contentType: "image/jpeg", size: 1, purpose: "CustomerPhoto" as const });

beforeEach(() => {
  api.uploadPhoto.mockReset();
  api.uploadPhoto.mockImplementation(async (f: File) => uploaded(`id-${f.name}`, f.name));
  vi.stubGlobal("URL", { ...URL, createObjectURL: () => "blob:x", revokeObjectURL: () => {} });
});

describe("PhotoPicker", () => {
  it("shows the rules and an empty slot", () => {
    render(<PhotoPicker onChange={() => {}} />);
    expect(screen.getByTestId("fotos-ayuda")).toHaveTextContent("JPG, PNG o WebP, de hasta 10 MB cada una.");
    expect(screen.getByTestId("fotos-agregar")).toBeInTheDocument();
  });

  it("uploads each photo alone and reports the ids of the ones that are ready", async () => {
    const onChange = vi.fn();
    render(<PhotoPicker onChange={onChange} />);

    await userEvent.upload(screen.getByTestId("fotos-input"), [file("a.jpg"), file("b.png", "image/png")]);

    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(["id-a.jpg", "id-b.png"]));
    expect(api.uploadPhoto).toHaveBeenCalledTimes(2);
    expect(screen.getAllByTestId(/^fotos-foto-/)).toHaveLength(2);
  });

  it("IMG-01: marks the photo with a problem, keeps the others and never sends it", async () => {
    const onChange = vi.fn();
    render(<PhotoPicker onChange={onChange} />);

    // El navegador deja elegir «todos los archivos» aunque el selector sugiera imágenes: se prueba sin el filtro.
    await userEvent.setup({ applyAccept: false }).upload(screen.getByTestId("fotos-input"), [file("buena.jpg"), file("doc.pdf", "application/pdf"), file("grande.jpg", "image/jpeg", 10 * 1024 * 1024 + 1)]);

    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(["id-buena.jpg"]));
    expect(api.uploadPhoto).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("fotos-error-doc.pdf")).toHaveTextContent("JPG, PNG o WebP");
    expect(screen.getByTestId("fotos-error-grande.jpg")).toHaveTextContent("10 MB");
  });

  it("IMG-01: accepts at most 3 photos and says so", async () => {
    const onChange = vi.fn();
    render(<PhotoPicker onChange={onChange} />);

    await userEvent.upload(screen.getByTestId("fotos-input"), [file("1.jpg"), file("2.jpg"), file("3.jpg"), file("4.jpg")]);

    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(["id-1.jpg", "id-2.jpg", "id-3.jpg"]));
    expect(screen.getByTestId("fotos-limite")).toHaveTextContent("hasta 3");
    expect(screen.queryByTestId("fotos-agregar")).not.toBeInTheDocument();
  });

  it("ARC-05: a failed upload can be retried without touching the other photos", async () => {
    const onChange = vi.fn();
    api.uploadPhoto.mockImplementation(async (f: File) => {
      if (f.name === "mala.jpg" && api.uploadPhoto.mock.calls.filter(([x]) => x.name === "mala.jpg").length === 1)
        throw new ApiError("ALMACENAMIENTO_NO_DISPONIBLE", "No pudimos guardar la foto en este momento.");
      return uploaded(`id-${f.name}`, f.name);
    });
    render(<PhotoPicker onChange={onChange} />);

    await userEvent.upload(screen.getByTestId("fotos-input"), [file("buena.jpg"), file("mala.jpg")]);

    expect(await screen.findByTestId("fotos-error-mala.jpg")).toHaveTextContent("No pudimos guardar");
    expect(onChange).toHaveBeenLastCalledWith(["id-buena.jpg"]);

    await userEvent.click(screen.getByTestId("fotos-reintentar-mala.jpg"));

    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(["id-buena.jpg", "id-mala.jpg"]));
    expect(screen.queryByTestId("fotos-error-mala.jpg")).not.toBeInTheDocument();
  });

  it("removing a photo updates the ids and frees the slot", async () => {
    const onChange = vi.fn();
    render(<PhotoPicker onChange={onChange} />);
    await userEvent.upload(screen.getByTestId("fotos-input"), [file("a.jpg"), file("b.jpg")]);
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(["id-a.jpg", "id-b.jpg"]));

    await userEvent.click(screen.getByTestId("fotos-quitar-a.jpg"));

    expect(onChange).toHaveBeenLastCalledWith(["id-b.jpg"]);
    expect(screen.queryByTestId("fotos-foto-a.jpg")).not.toBeInTheDocument();
  });
});
