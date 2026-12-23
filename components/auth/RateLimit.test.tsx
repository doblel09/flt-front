import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { LoginForm } from "./LoginForm";
import { RecoverForm } from "./RecoverForm";
import { SecondStepForm } from "./SecondStepForm";
import { SetPasswordForm } from "./SetPasswordForm";

const login = vi.fn();
const verifySecondStep = vi.fn();
const requestPasswordLink = vi.fn();
const setPassword = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  login: (...a: unknown[]) => login(...a),
  verifySecondStep: (...a: unknown[]) => verifySecondStep(...a),
  requestPasswordLink: (...a: unknown[]) => requestPasswordLink(...a),
  setPassword: (...a: unknown[]) => setPassword(...a),
}));

const TOO_MANY = () =>
  new ApiError("DEMASIADAS_SOLICITUDES", "Hiciste muchas solicitudes. Espera 42 segundos e intenta de nuevo.", 42);

beforeEach(() => window.history.replaceState(null, "", "/acceso/contrasena#tok.123.abc"));
afterEach(() => {
  [login, verifySecondStep, requestPasswordLink, setPassword].forEach((m) => m.mockReset());
  window.history.replaceState(null, "", "/");
});

/** LIM-02: pasar el límite no pierde lo que la persona escribió. Puede corregir o esperar y volver a enviar. */
describe("when the API answers 429 (too many requests)", () => {
  it("the login form shows the wait time and keeps the email and the password", async () => {
    login.mockRejectedValue(TOO_MANY());
    render(<LoginForm onStep={vi.fn()} />);

    await userEvent.type(screen.getByTestId("acceso-correo"), "t@flt.example");
    await userEvent.type(screen.getByTestId("acceso-contrasena"), "Clave-Larga-91!");
    await userEvent.click(screen.getByTestId("acceso-entrar"));

    expect(await screen.findByTestId("acceso-error")).toHaveTextContent("Espera 42 segundos");
    expect(screen.getByTestId("acceso-correo")).toHaveValue("t@flt.example");
    expect(screen.getByTestId("acceso-contrasena")).toHaveValue("Clave-Larga-91!");
    expect(screen.getByTestId("acceso-entrar")).toBeEnabled();
  });

  it("the login form sends again with the same values once the person retries", async () => {
    login.mockRejectedValueOnce(TOO_MANY()).mockReturnValue(new Promise(() => {}));
    render(<LoginForm onStep={vi.fn()} />);
    await userEvent.type(screen.getByTestId("acceso-correo"), "t@flt.example");
    await userEvent.type(screen.getByTestId("acceso-contrasena"), "Clave-Larga-91!");
    await userEvent.click(screen.getByTestId("acceso-entrar"));
    await screen.findByTestId("acceso-error");

    await userEvent.click(screen.getByTestId("acceso-entrar"));

    expect(login).toHaveBeenLastCalledWith("t@flt.example", "Clave-Larga-91!");
  });

  it("the second step keeps the code", async () => {
    verifySecondStep.mockRejectedValue(TOO_MANY());
    render(<SecondStepForm onSuccess={vi.fn()} onExpired={vi.fn()} />);

    await userEvent.type(screen.getByTestId("segundo-paso-codigo"), "123456");
    await userEvent.click(screen.getByTestId("segundo-paso-verificar"));

    expect(await screen.findByTestId("segundo-paso-error")).toHaveTextContent("Espera 42 segundos");
    expect(screen.getByTestId("segundo-paso-codigo")).toHaveValue("123456");
  });

  it("asking for a link keeps the email and does not go to «link sent»", async () => {
    requestPasswordLink.mockRejectedValue(TOO_MANY());
    render(<RecoverForm />);

    await userEvent.type(screen.getByTestId("contrasena-correo"), "t@flt.example");
    await userEvent.click(screen.getByTestId("contrasena-enviar"));

    expect(await screen.findByTestId("contrasena-error")).toHaveTextContent("Espera 42 segundos");
    expect(screen.getByTestId("contrasena-correo")).toHaveValue("t@flt.example");
  });

  it("saving the password keeps both fields and does not call the link invalid", async () => {
    setPassword.mockRejectedValue(TOO_MANY());
    render(<SetPasswordForm />);

    await userEvent.type(screen.getByTestId("contrasena-nueva"), "Nueva-Clave-Larga-77!");
    await userEvent.type(screen.getByTestId("contrasena-repetir"), "Nueva-Clave-Larga-77!");
    await userEvent.click(screen.getByTestId("contrasena-guardar"));

    expect(await screen.findByTestId("contrasena-error")).toHaveTextContent("Espera 42 segundos");
    expect(screen.getByTestId("contrasena-nueva")).toHaveValue("Nueva-Clave-Larga-77!");
    expect(screen.getByTestId("contrasena-repetir")).toHaveValue("Nueva-Clave-Larga-77!");
    expect(screen.queryByTestId("contrasena-enlace-invalido")).not.toBeInTheDocument();
  });
});
