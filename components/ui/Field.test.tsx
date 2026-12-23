import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Field } from "./Field";

describe("Field", () => {
  it("associates the label with the input and puts the data-testid on the input", async () => {
    render(<Field testId="login-correo" label="Correo" />);
    const input = screen.getByLabelText("Correo");
    expect(input).toBe(screen.getByTestId("login-correo"));
    await userEvent.type(input, "a@b.do");
    expect(input).toHaveValue("a@b.do");
  });

  it("with an error it shows it, marks the field invalid and describes it", () => {
    render(<Field testId="login-correo" label="Correo" error="Escribe un correo válido." />);
    const input = screen.getByTestId("login-correo");
    expect(input).toHaveAttribute("aria-invalid", "true");
    const error = screen.getByTestId("login-correo-error");
    expect(error).toHaveTextContent("Escribe un correo válido.");
    expect(input).toHaveAttribute("aria-describedby", error.id);
  });

  it("without an error it does not mark the field invalid", () => {
    render(<Field testId="login-correo" label="Correo" />);
    expect(screen.getByTestId("login-correo")).not.toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByTestId("login-correo-error")).toBeNull();
  });
});
