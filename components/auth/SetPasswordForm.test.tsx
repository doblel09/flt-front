import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { SetPasswordForm } from "./SetPasswordForm";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const setPassword = vi.fn();
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  setPassword: (...a: unknown[]) => setPassword(...a),
}));

const GOOD = "Nueva-Clave-Larga-77!";

beforeEach(() => {
  window.history.replaceState(null, "", "/acceso/contrasena#tok.123.abc");
});
afterEach(() => {
  [replace, setPassword].forEach((m) => m.mockReset());
  window.history.replaceState(null, "", "/");
});

async function fill(first: string, second: string) {
  if (first) await userEvent.type(screen.getByTestId("contrasena-nueva"), first);
  if (second) await userEvent.type(screen.getByTestId("contrasena-repetir"), second);
}

describe("SetPasswordForm", () => {
  it("shows the two fields, the note about closing sessions and the save button", () => {
    render(<SetPasswordForm />);

    expect(screen.getByLabelText("Contraseña nueva")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Repite la contraseña")).toHaveAttribute("type", "password");
    expect(screen.getByTestId("contrasena-guardar")).toHaveTextContent("Guardar contraseña");
    expect(screen.getByTestId("contrasena-aviso-sesiones")).toHaveTextContent("Al guardarla se cerrará tu sesión en todos los equipos.");
    expect(screen.getByTestId("contrasena-ayuda")).toHaveTextContent("Usa al menos 12 caracteres. Puede ser una frase.");
  });

  it("never prints the token on the page", () => {
    render(<SetPasswordForm />);

    expect(document.body.textContent).not.toContain("tok.123.abc");
  });

  it("without a token in the link it says so and offers another link, with no form", () => {
    window.history.replaceState(null, "", "/acceso/contrasena");
    render(<SetPasswordForm />);

    expect(screen.getByTestId("contrasena-enlace-invalido")).toHaveTextContent("El enlace venció o ya se usó. Pide otro.");
    expect(screen.getByTestId("contrasena-otro")).toHaveAttribute("href", "/acceso/recuperar");
    expect(screen.queryByTestId("contrasena-nueva")).not.toBeInTheDocument();
  });

  it("asks for at least 12 characters before calling the API", async () => {
    render(<SetPasswordForm />);

    await fill("Corta-1!", "Corta-1!");
    await userEvent.click(screen.getByTestId("contrasena-guardar"));

    expect(screen.getByTestId("contrasena-nueva-error")).toHaveTextContent("Usa al menos 12 caracteres.");
    expect(setPassword).not.toHaveBeenCalled();
  });

  it("asks for both passwords to match before calling the API", async () => {
    render(<SetPasswordForm />);

    await fill(GOOD, GOOD + "x");
    await userEvent.click(screen.getByTestId("contrasena-guardar"));

    expect(screen.getByTestId("contrasena-repetir-error")).toHaveTextContent("Las contraseñas no son iguales.");
    expect(setPassword).not.toHaveBeenCalled();
  });

  it("saves with the token from the link and goes to the login with a notice", async () => {
    setPassword.mockResolvedValue(undefined);
    render(<SetPasswordForm />);

    await fill(GOOD, GOOD);
    await userEvent.click(screen.getByTestId("contrasena-guardar"));

    expect(setPassword).toHaveBeenCalledWith("tok.123.abc", GOOD, GOOD);
    expect(replace).toHaveBeenCalledWith("/acceso?aviso=contrasena");
    // El token ya no sirve y no se queda en la barra de direcciones.
    expect(window.location.hash).toBe("");
  });

  it("an invalid or expired link hides the form and offers another link", async () => {
    setPassword.mockRejectedValue(new ApiError("ENLACE_INVALIDO", "El enlace venció o ya se usó. Pide otro."));
    render(<SetPasswordForm />);

    await fill(GOOD, GOOD);
    await userEvent.click(screen.getByTestId("contrasena-guardar"));

    expect(await screen.findByTestId("contrasena-enlace-invalido")).toHaveTextContent("El enlace venció o ya se usó. Pide otro.");
    expect(screen.getByTestId("contrasena-otro")).toHaveAttribute("href", "/acceso/recuperar");
    expect(screen.queryByTestId("contrasena-nueva")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("a password the server finds weak shows its message and keeps the form", async () => {
    setPassword.mockRejectedValue(new ApiError("CONTRASENA_DEBIL", "La contraseña debe tener al menos 12 caracteres, con mayúscula, minúscula, número y símbolo."));
    render(<SetPasswordForm />);

    await fill("frase larga sin mayusculas", "frase larga sin mayusculas");
    await userEvent.click(screen.getByTestId("contrasena-guardar"));

    expect(await screen.findByTestId("contrasena-error")).toHaveTextContent("mayúscula, minúscula, número y símbolo");
    expect(screen.getByTestId("contrasena-nueva")).toBeInTheDocument();
    expect(screen.queryByTestId("contrasena-enlace-invalido")).not.toBeInTheDocument();
  });

  it("shows a generic Spanish message for an unexpected error", async () => {
    setPassword.mockRejectedValue(new Error("boom"));
    render(<SetPasswordForm />);

    await fill(GOOD, GOOD);
    await userEvent.click(screen.getByTestId("contrasena-guardar"));

    expect(await screen.findByTestId("contrasena-error")).toHaveTextContent("Ocurrió un error inesperado");
  });

  it("disables the button while it saves so the link is not used twice", async () => {
    setPassword.mockReturnValue(new Promise(() => {}));
    render(<SetPasswordForm />);

    await fill(GOOD, GOOD);
    await userEvent.click(screen.getByTestId("contrasena-guardar"));

    expect(screen.getByTestId("contrasena-guardar")).toBeDisabled();
    expect(setPassword).toHaveBeenCalledTimes(1);
  });
});
