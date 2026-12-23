import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { EnrollmentForm } from "./EnrollmentForm";

const startEnrollment = vi.fn();
const confirmEnrollment = vi.fn();
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  startEnrollment: (...args: unknown[]) => startEnrollment(...args),
  confirmEnrollment: (...args: unknown[]) => confirmEnrollment(...args),
}));

afterEach(() => {
  startEnrollment.mockReset();
  confirmEnrollment.mockReset();
});

const enrollment = {
  secretKey: "JBSWY3DPEHPK3PXP",
  authenticatorUri: "otpauth://totp/FLT%20Technologies:t%40flt.example?secret=JBSWY3DPEHPK3PXP&issuer=FLT%20Technologies",
};
const session = { user: { id: "1", name: "Técnico", email: "t@flt.example", role: "Technician", isActive: true }, expiresAt: "2026-03-10T11:15:00Z" };

describe("EnrollmentForm", () => {
  it("shows loading while it asks the API for the key", () => {
    startEnrollment.mockReturnValue(new Promise(() => {}));
    render(<EnrollmentForm onSuccess={vi.fn()} onExpired={vi.fn()} />);
    expect(screen.getByTestId("alta-cargando")).toBeInTheDocument();
  });

  it("shows the QR and the key written out so it can be typed by hand", async () => {
    startEnrollment.mockResolvedValue(enrollment);
    render(<EnrollmentForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    const qr = await screen.findByTestId("alta-qr");
    expect(qr.querySelector("svg")).not.toBeNull();
    expect(screen.getByTestId("alta-clave")).toHaveTextContent("JBSW Y3DP EHPK 3PXP");
    expect(screen.getByText(/Escanea este código/i)).toBeInTheDocument();
  });

  it("confirms with the code and reports the session", async () => {
    startEnrollment.mockResolvedValue(enrollment);
    confirmEnrollment.mockResolvedValue(session);
    const onSuccess = vi.fn();
    render(<EnrollmentForm onSuccess={onSuccess} onExpired={vi.fn()} />);

    await userEvent.type(await screen.findByTestId("alta-codigo"), "654321");
    await userEvent.click(screen.getByTestId("alta-confirmar"));

    expect(confirmEnrollment).toHaveBeenCalledWith("654321");
    expect(onSuccess).toHaveBeenCalledWith(session);
  });

  it("shows the API's message when the code does not match and lets the person retry", async () => {
    startEnrollment.mockResolvedValue(enrollment);
    confirmEnrollment.mockRejectedValue(new ApiError("CODIGO_INVALIDO", "El código no es válido."));
    render(<EnrollmentForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    await userEvent.type(await screen.findByTestId("alta-codigo"), "654321");
    await userEvent.click(screen.getByTestId("alta-confirmar"));

    expect(await screen.findByTestId("alta-error")).toHaveTextContent("El código no es válido.");
    expect(screen.getByTestId("alta-confirmar")).toBeEnabled();
  });

  it("goes back to the start when the pending step expired", async () => {
    startEnrollment.mockRejectedValue(new ApiError("SESION_INVALIDA", "Tu sesión no es válida o expiró."));
    const onExpired = vi.fn();
    render(<EnrollmentForm onSuccess={vi.fn()} onExpired={onExpired} />);

    await vi.waitFor(() => expect(onExpired).toHaveBeenCalled());
  });

  it("explains a failure to load the key and allows retrying", async () => {
    startEnrollment.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio."));
    render(<EnrollmentForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    expect(await screen.findByTestId("alta-error")).toHaveTextContent("No hay conexión con el servicio.");

    startEnrollment.mockResolvedValueOnce(enrollment);
    await userEvent.click(screen.getByTestId("alta-reintentar"));
    expect(await screen.findByTestId("alta-qr")).toBeInTheDocument();
  });

  it("requires the 6 digits before confirming", async () => {
    startEnrollment.mockResolvedValue(enrollment);
    render(<EnrollmentForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    await userEvent.type(await screen.findByTestId("alta-codigo"), "12");
    await userEvent.click(screen.getByTestId("alta-confirmar"));

    expect(confirmEnrollment).not.toHaveBeenCalled();
    expect(screen.getByTestId("alta-error")).toHaveTextContent("Escribe los 6 dígitos del código.");
  });
});

describe("EnrollmentForm: elementos del diseño", () => {
  it("offers the otpauth link to open the app from the phone", async () => {
    startEnrollment.mockResolvedValue(enrollment);
    render(<EnrollmentForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    expect(await screen.findByTestId("alta-abrir-app")).toHaveAttribute("href", enrollment.authenticatorUri);
  });

  it("copies the key (without the grouping spaces) and says so", async () => {
    startEnrollment.mockResolvedValue(enrollment);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<EnrollmentForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    await userEvent.click(await screen.findByTestId("alta-copiar"));

    expect(writeText).toHaveBeenCalledWith("JBSWY3DPEHPK3PXP");
    expect(await screen.findByText("Clave copiada")).toBeInTheDocument();
  });

  it("keeps working if the clipboard is not available", async () => {
    startEnrollment.mockResolvedValue(enrollment);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) }, configurable: true });
    render(<EnrollmentForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    await userEvent.click(await screen.findByTestId("alta-copiar"));

    expect(screen.getByTestId("alta-copiar")).toHaveTextContent("Copiar clave");
    expect(screen.getByTestId("alta-clave")).toBeVisible();
  });

  it("follows the three numbered steps of the design", async () => {
    startEnrollment.mockResolvedValue(enrollment);
    render(<EnrollmentForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    await screen.findByTestId("alta-qr");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "1. Instala una aplicación de códigos",
      "2. Escanea este código",
      "3. Escribe el código que aparece",
    ]);
    expect(screen.getByTestId("alta-confirmar")).toHaveTextContent("Activar y continuar");
  });
});
