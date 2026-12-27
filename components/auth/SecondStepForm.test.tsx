import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { SecondStepForm } from "./SecondStepForm";

const verifySecondStep = vi.fn();
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  verifySecondStep: (...args: unknown[]) => verifySecondStep(...args),
}));

afterEach(() => verifySecondStep.mockReset());

const session = { user: { id: "1", name: "Técnico", email: "t@flt.example", role: "Technician", isActive: true }, expiresAt: "2026-03-10T11:15:00Z" };

describe("SecondStepForm", () => {
  it("asks for the 6-digit code of the authenticator app", () => {
    render(<SecondStepForm onSuccess={vi.fn()} onExpired={vi.fn()} />);
    const input = screen.getByLabelText("Código de 6 dígitos");
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("autocomplete", "one-time-code");
  });

  it("sends the code and reports the session", async () => {
    verifySecondStep.mockResolvedValue(session);
    const onSuccess = vi.fn();
    render(<SecondStepForm onSuccess={onSuccess} onExpired={vi.fn()} />);

    await userEvent.type(screen.getByTestId("segundo-paso-codigo"), "123456");
    await userEvent.click(screen.getByTestId("segundo-paso-verificar"));

    expect(verifySecondStep).toHaveBeenCalledWith("123456");
    expect(onSuccess).toHaveBeenCalledWith(session);
  });

  it("ignores spaces the app may add (123 456)", async () => {
    verifySecondStep.mockResolvedValue(session);
    render(<SecondStepForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    await userEvent.type(screen.getByTestId("segundo-paso-codigo"), "123 456");
    await userEvent.click(screen.getByTestId("segundo-paso-verificar"));

    expect(verifySecondStep).toHaveBeenCalledWith("123456");
  });

  it("does not call the API with an incomplete code", async () => {
    render(<SecondStepForm onSuccess={vi.fn()} onExpired={vi.fn()} />);
    await userEvent.type(screen.getByTestId("segundo-paso-codigo"), "123");
    await userEvent.click(screen.getByTestId("segundo-paso-verificar"));

    expect(verifySecondStep).not.toHaveBeenCalled();
    expect(screen.getByTestId("segundo-paso-error")).toHaveTextContent("Escribe los 6 dígitos del código.");
  });

  it("shows the API's message for a wrong or already used code and lets the person try again", async () => {
    verifySecondStep.mockRejectedValue(new ApiError("CODIGO_INVALIDO", "El código no es válido. Revisa tu app autenticadora."));
    const onSuccess = vi.fn();
    render(<SecondStepForm onSuccess={onSuccess} onExpired={vi.fn()} />);

    await userEvent.type(screen.getByTestId("segundo-paso-codigo"), "123456");
    await userEvent.click(screen.getByTestId("segundo-paso-verificar"));

    expect(await screen.findByTestId("segundo-paso-error")).toHaveTextContent("El código no es válido");
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByTestId("segundo-paso-verificar")).toBeEnabled();
  });

  it("goes back to the start when the pending step expired", async () => {
    verifySecondStep.mockRejectedValue(new ApiError("SESION_INVALIDA", "Tu sesión no es válida o expiró."));
    const onExpired = vi.fn();
    render(<SecondStepForm onSuccess={vi.fn()} onExpired={onExpired} />);

    await userEvent.type(screen.getByTestId("segundo-paso-codigo"), "123456");
    await userEvent.click(screen.getByTestId("segundo-paso-verificar"));

    expect(onExpired).toHaveBeenCalled();
  });

  it("shows the lock message from the API", async () => {
    verifySecondStep.mockRejectedValue(new ApiError("CUENTA_BLOQUEADA", "Tu cuenta está bloqueada por 15 minutos."));
    render(<SecondStepForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    await userEvent.type(screen.getByTestId("segundo-paso-codigo"), "123456");
    await userEvent.click(screen.getByTestId("segundo-paso-verificar"));

    expect(await screen.findByTestId("segundo-paso-error")).toHaveTextContent("bloqueada por 15 minutos");
  });
});
