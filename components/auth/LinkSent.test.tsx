import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LinkSent } from "./LinkSent";

describe("LinkSent", () => {
  it("says the same thing whether or not the email has an account", () => {
    render(<LinkSent />);

    expect(screen.getByTestId("contrasena-enviado-texto")).toHaveTextContent(
      "Si ese correo tiene una cuenta, recibirás un enlace en unos minutos. Funciona durante 1 hora y se usa una sola vez.",
    );
    expect(screen.getByTestId("contrasena-enviado-ayuda")).toHaveTextContent("¿No llegó? Mira en correo no deseado o pide otro.");
  });

  it("offers to ask for another link and to go back to the login", () => {
    render(<LinkSent />);

    expect(screen.getByTestId("contrasena-otro")).toHaveTextContent("Pedir otro enlace");
    expect(screen.getByTestId("contrasena-otro")).toHaveAttribute("href", "/acceso/recuperar");
    expect(screen.getByTestId("contrasena-volver")).toHaveTextContent("Volver a entrar");
    expect(screen.getByTestId("contrasena-volver")).toHaveAttribute("href", "/acceso");
  });
});
