import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { LoginForm } from "./LoginForm";

const login = vi.fn();
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  login: (...args: unknown[]) => login(...args),
}));

afterEach(() => login.mockReset());

async function fill(email: string, password: string) {
  if (email) await userEvent.type(screen.getByTestId("acceso-correo"), email);
  if (password) await userEvent.type(screen.getByTestId("acceso-contrasena"), password);
}

describe("LoginForm", () => {
  it("asks for email and password and offers no way to register", () => {
    render(<LoginForm onStep={vi.fn()} />);
    expect(screen.getByLabelText("Correo")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("type", "password");
    expect(screen.getByTestId("acceso-entrar")).toHaveTextContent("Continuar");
    expect(screen.queryByText(/regístrate|crear cuenta|registro/i)).not.toBeInTheDocument();
  });

  it("offers «Olvidé mi contraseña», which leads to asking for a link", () => {
    render(<LoginForm onStep={vi.fn()} />);

    expect(screen.getByTestId("acceso-olvide")).toHaveTextContent("Olvidé mi contraseña");
    expect(screen.getByTestId("acceso-olvide")).toHaveAttribute("href", "/acceso/recuperar");
  });

  it("sends the credentials and passes on the next step", async () => {
    login.mockResolvedValue({ step: "VerifySecondStep" });
    const onStep = vi.fn();
    render(<LoginForm onStep={onStep} />);

    await fill("t@flt.example", "Clave-Larga-91!");
    await userEvent.click(screen.getByTestId("acceso-entrar"));

    expect(login).toHaveBeenCalledWith("t@flt.example", "Clave-Larga-91!");
    expect(onStep).toHaveBeenCalledWith("VerifySecondStep");
  });

  it("can be submitted with the Enter key", async () => {
    login.mockResolvedValue({ step: "EnrollSecondStep" });
    const onStep = vi.fn();
    render(<LoginForm onStep={onStep} />);

    await fill("t@flt.example", "Clave-Larga-91!");
    await userEvent.type(screen.getByTestId("acceso-contrasena"), "{Enter}");

    expect(onStep).toHaveBeenCalledWith("EnrollSecondStep");
  });

  it("does not call the API when a field is empty", async () => {
    render(<LoginForm onStep={vi.fn()} />);
    await fill("t@flt.example", "");
    await userEvent.click(screen.getByTestId("acceso-entrar"));

    expect(login).not.toHaveBeenCalled();
    expect(screen.getByTestId("acceso-error")).toHaveTextContent("Escribe tu correo y tu contraseña.");
  });

  it("shows the API's message when the credentials are wrong and keeps the email", async () => {
    login.mockRejectedValue(new ApiError("CREDENCIALES_INVALIDAS", "El correo o la contraseña son incorrectos."));
    const onStep = vi.fn();
    render(<LoginForm onStep={onStep} />);

    await fill("t@flt.example", "mala");
    await userEvent.click(screen.getByTestId("acceso-entrar"));

    expect(await screen.findByTestId("acceso-error")).toHaveTextContent("El correo o la contraseña son incorrectos.");
    expect(onStep).not.toHaveBeenCalled();
    expect(screen.getByTestId("acceso-correo")).toHaveValue("t@flt.example");
  });

  it("shows the lock message from the API", async () => {
    login.mockRejectedValue(new ApiError("CUENTA_BLOQUEADA", "Demasiados intentos fallidos. Tu cuenta está bloqueada por 15 minutos."));
    render(<LoginForm onStep={vi.fn()} />);

    await fill("t@flt.example", "mala");
    await userEvent.click(screen.getByTestId("acceso-entrar"));

    expect(await screen.findByTestId("acceso-error")).toHaveTextContent("bloqueada por 15 minutos");
  });

  it("disables the button while it waits for the API", async () => {
    login.mockReturnValue(new Promise(() => {}));
    render(<LoginForm onStep={vi.fn()} />);

    await fill("t@flt.example", "Clave-Larga-91!");
    await userEvent.click(screen.getByTestId("acceso-entrar"));

    expect(screen.getByTestId("acceso-entrar")).toBeDisabled();
  });
});
