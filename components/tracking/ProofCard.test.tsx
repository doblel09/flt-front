import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { TrackingDto, TrackingProofDto } from "@/lib/api/types";
import { ProofCard } from "./ProofCard";

const api = vi.hoisted(() => ({ uploadProof: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const proof = (change: Partial<TrackingProofDto> = {}): TrackingProofDto => ({ canUpload: true, status: null, rejectionReason: null, uploadedAt: null, ...change });
const updated = { number: "0007" } as TrackingDto;
const file = (name = "comprobante.png", type = "image/png", size = 2000) => new File([new Uint8Array(size)], name, { type });

beforeEach(() => {
  api.uploadProof.mockReset();
});

describe("ProofCard (TIE-03)", () => {
  it("asks for the proof when none was uploaded yet", () => {
    render(<ProofCard code="abc" proof={proof()} onUpdated={vi.fn()} />);

    expect(screen.getByTestId("orden-comprobante-estado")).toHaveTextContent("Sube el comprobante de tu transferencia");
    expect(screen.getByTestId("orden-comprobante-subir")).toHaveTextContent("Subir comprobante");
    expect(screen.getByTestId("orden-comprobante-ayuda")).toHaveTextContent("JPG, PNG, WebP o PDF, de hasta 10 MB");
  });

  it("uploads an image and reports the updated order", async () => {
    api.uploadProof.mockResolvedValue(updated);
    const onUpdated = vi.fn();
    render(<ProofCard code="abc" proof={proof()} onUpdated={onUpdated} />);

    await userEvent.upload(screen.getByTestId("orden-comprobante-input"), file());

    expect(api.uploadProof).toHaveBeenCalledWith("abc", expect.objectContaining({ name: "comprobante.png" }));
    await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledWith(updated));
  });

  it("uploads a PDF", async () => {
    api.uploadProof.mockResolvedValue(updated);
    render(<ProofCard code="abc" proof={proof()} onUpdated={vi.fn()} />);

    await userEvent.upload(screen.getByTestId("orden-comprobante-input"), file("pago.pdf", "application/pdf"));

    expect(api.uploadProof).toHaveBeenCalledTimes(1);
  });

  it("shows loading while the file is being sent", async () => {
    let finish: (o: TrackingDto) => void = () => {};
    api.uploadProof.mockReturnValue(new Promise<TrackingDto>((r) => (finish = r)));
    render(<ProofCard code="abc" proof={proof()} onUpdated={vi.fn()} />);

    await userEvent.upload(screen.getByTestId("orden-comprobante-input"), file());

    expect(await screen.findByTestId("orden-comprobante-subiendo")).toHaveTextContent("Subiendo");
    expect(screen.getByTestId("orden-comprobante-subir")).toBeDisabled();
    finish(updated);
  });

  it("rejects in the browser a file of another type or over 10 MB, without calling the API", async () => {
    render(<ProofCard code="abc" proof={proof()} onUpdated={vi.fn()} />);
    const input = screen.getByTestId("orden-comprobante-input");

    await userEvent.upload(input, file("nota.txt", "text/plain"), { applyAccept: false });
    expect(screen.getByTestId("orden-comprobante-error")).toHaveTextContent("Usa una imagen JPG, PNG o WebP, o un PDF.");

    await userEvent.upload(input, file("grande.pdf", "application/pdf", 10 * 1024 * 1024 + 1));
    expect(screen.getByTestId("orden-comprobante-error")).toHaveTextContent("Pesa más de 10 MB");
    expect(api.uploadProof).not.toHaveBeenCalled();
  });

  it("shows the message of the server when the file is invalid and lets the customer try again", async () => {
    api.uploadProof.mockRejectedValue(new ApiError("ARCHIVO_INVALIDO", "El archivo no es una imagen ni un PDF válido."));
    render(<ProofCard code="abc" proof={proof()} onUpdated={vi.fn()} />);

    await userEvent.upload(screen.getByTestId("orden-comprobante-input"), file());

    expect(await screen.findByTestId("orden-comprobante-error")).toHaveTextContent("El archivo no es una imagen ni un PDF válido.");
    expect(screen.getByTestId("orden-comprobante-subir")).toBeEnabled();
  });

  it("pending review says it is being reviewed and allows replacing it", () => {
    render(<ProofCard code="abc" proof={proof({ status: "PendingReview", uploadedAt: "2026-12-22T20:10:00Z" })} onUpdated={vi.fn()} />);

    expect(screen.getByTestId("orden-comprobante-estado")).toHaveTextContent("Recibimos tu comprobante. Lo estamos revisando.");
    expect(screen.getByTestId("orden-comprobante-subir")).toHaveTextContent("Reemplazar comprobante");
  });

  it("approved shows approval and no upload", () => {
    render(<ProofCard code="abc" proof={proof({ status: "Approved", canUpload: false })} onUpdated={vi.fn()} />);

    expect(screen.getByTestId("orden-comprobante-estado")).toHaveTextContent("Aprobamos tu comprobante");
    expect(screen.queryByTestId("orden-comprobante-subir")).not.toBeInTheDocument();
  });

  it("rejected shows the reason and offers to upload another", () => {
    render(<ProofCard code="abc" proof={proof({ status: "Rejected", rejectionReason: "No se ve el monto." })} onUpdated={vi.fn()} />);

    expect(screen.getByTestId("orden-comprobante-estado")).toHaveTextContent("No pudimos aceptar tu comprobante");
    expect(screen.getByTestId("orden-comprobante-motivo")).toHaveTextContent("No se ve el monto.");
    expect(screen.getByTestId("orden-comprobante-subir")).toHaveTextContent("Subir otro comprobante");
  });

  it("when the order cannot receive a proof (not canUpload and nothing sent) it says nothing to upload", () => {
    render(<ProofCard code="abc" proof={proof({ canUpload: false })} onUpdated={vi.fn()} />);

    expect(screen.queryByTestId("orden-comprobante-subir")).not.toBeInTheDocument();
  });
});
