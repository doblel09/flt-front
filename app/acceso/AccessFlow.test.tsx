import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { AccessFlow } from "./AccessFlow";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const login = vi.fn();
const startEnrollment = vi.fn();
const confirmEnrollment = vi.fn();
const verifySecondStep = vi.fn();
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  login: (...a: unknown[]) => login(...a),
  startEnrollment: (...a: unknown[]) => startEnrollment(...a),
  confirmEnrollment: (...a: unknown[]) => confirmEnrollment(...a),
  verifySecondStep: (...a: unknown[]) => verifySecondStep(...a),
}));

afterEach(() => [replace, login, startEnrollment, confirmEnrollment, verifySecondStep].forEach((m) => m.mockReset()));

const session = { user: { id: "1", name: "Técnico", email: "t@flt.example", role: "Technician", isActive: true }, expiresAt: "2026-03-10T11:15:00Z" };

async function signInWithPassword() {
  await userEvent.type(screen.getByTestId("acceso-correo"), "t@flt.example");
  await userEvent.type(screen.getByTestId("acceso-contrasena"), "Clave-Larga-91!");
  await userEvent.click(screen.getByTestId("acceso-entrar"));
}

describe("AccessFlow", () => {
  it("starts at the password step", () => {
    render(<AccessFlow />);
    expect(screen.getByTestId("acceso-correo")).toBeInTheDocument();
    expect(screen.queryByTestId("segundo-paso-codigo")).not.toBeInTheDocument();
  });

  it("a user who already has the second step is asked for the code, and then goes to the panel", async () => {
    login.mockResolvedValue({ step: "VerifySecondStep" });
    verifySecondStep.mockResolvedValue(session);
    render(<AccessFlow />);

    await signInWithPassword();
    await userEvent.type(await screen.findByTestId("segundo-paso-codigo"), "123456");
    await userEvent.click(screen.getByTestId("segundo-paso-verificar"));

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/panel"));
  });

  it("a user without the second step is shown the enrollment, and then goes to the panel", async () => {
    login.mockResolvedValue({ step: "EnrollSecondStep" });
    startEnrollment.mockResolvedValue({ secretKey: "JBSWY3DPEHPK3PXP", authenticatorUri: "otpauth://totp/x?secret=JBSWY3DPEHPK3PXP" });
    confirmEnrollment.mockResolvedValue(session);
    render(<AccessFlow />);

    await signInWithPassword();
    expect(await screen.findByTestId("alta-qr")).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("alta-codigo"), "123456");
    await userEvent.click(screen.getByTestId("alta-confirmar"));

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/panel"));
  });

  it("when the pending step expires it returns to the password with an explanation", async () => {
    login.mockResolvedValue({ step: "VerifySecondStep" });
    verifySecondStep.mockRejectedValue(new ApiError("SESION_INVALIDA", "Tu sesión no es válida o expiró."));
    render(<AccessFlow />);

    await signInWithPassword();
    await userEvent.type(await screen.findByTestId("segundo-paso-codigo"), "123456");
    await userEvent.click(screen.getByTestId("segundo-paso-verificar"));

    expect(await screen.findByTestId("acceso-aviso")).toHaveTextContent("Tu inicio de sesión expiró. Empieza de nuevo.");
    expect(screen.getByTestId("acceso-correo")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("lets the person go back to the password step from the code step", async () => {
    login.mockResolvedValue({ step: "VerifySecondStep" });
    render(<AccessFlow />);

    await signInWithPassword();
    await userEvent.click(await screen.findByTestId("segundo-paso-volver"));

    expect(screen.getByTestId("acceso-correo")).toBeInTheDocument();
  });
});

describe("AccessFlow: títulos del diseño", () => {
  it("each step has its own title", async () => {
    login.mockResolvedValue({ step: "VerifySecondStep" });
    render(<AccessFlow />);
    expect(screen.getByTestId("acceso-titulo")).toHaveTextContent("Entra al panel");

    await signInWithPassword();
    expect(await screen.findByTestId("segundo-paso-codigo")).toBeInTheDocument();
    expect(screen.getByTestId("acceso-titulo")).toHaveTextContent("Escribe tu código");
  });

  it("the enrollment step is titled «Protege tu cuenta»", async () => {
    login.mockResolvedValue({ step: "EnrollSecondStep" });
    startEnrollment.mockResolvedValue({ secretKey: "JBSWY3DPEHPK3PXP", authenticatorUri: "otpauth://totp/x?secret=JBSWY3DPEHPK3PXP" });
    render(<AccessFlow />);

    await signInWithPassword();

    expect(await screen.findByTestId("alta-qr")).toBeInTheDocument();
    expect(screen.getByTestId("acceso-titulo")).toHaveTextContent("Protege tu cuenta");
  });

  it("does not offer the recovery routes the design shows but this requirement does not build", async () => {
    login.mockResolvedValue({ step: "VerifySecondStep" });
    render(<AccessFlow />);
    expect(screen.queryByText(/olvidé mi contraseña/i)).not.toBeInTheDocument();

    await signInWithPassword();
    await screen.findByTestId("segundo-paso-codigo");
    expect(screen.queryByText(/código de recuperación/i)).not.toBeInTheDocument();
  });
});
