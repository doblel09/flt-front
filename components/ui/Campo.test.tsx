import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Campo } from "./Campo";

describe("Campo", () => {
  it("asocia la etiqueta con el input y usa el data-testid en el input", async () => {
    render(<Campo testId="login-correo" etiqueta="Correo" />);
    const input = screen.getByLabelText("Correo");
    expect(input).toBe(screen.getByTestId("login-correo"));
    await userEvent.type(input, "a@b.do");
    expect(input).toHaveValue("a@b.do");
  });

  it("con error lo muestra, marca el campo inválido y lo describe", () => {
    render(<Campo testId="login-correo" etiqueta="Correo" error="Escribe un correo válido." />);
    const input = screen.getByTestId("login-correo");
    expect(input).toHaveAttribute("aria-invalid", "true");
    const error = screen.getByTestId("login-correo-error");
    expect(error).toHaveTextContent("Escribe un correo válido.");
    expect(input).toHaveAttribute("aria-describedby", error.id);
  });

  it("sin error no marca el campo inválido", () => {
    render(<Campo testId="login-correo" etiqueta="Correo" />);
    expect(screen.getByTestId("login-correo")).not.toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByTestId("login-correo-error")).toBeNull();
  });
});
