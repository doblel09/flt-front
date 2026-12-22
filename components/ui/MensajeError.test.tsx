import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MensajeError } from "./MensajeError";

describe("MensajeError", () => {
  it("anuncia el mensaje como alerta", () => {
    render(<MensajeError testId="estado-error">El servicio no responde.</MensajeError>);
    const alerta = screen.getByRole("alert");
    expect(alerta).toBe(screen.getByTestId("estado-error"));
    expect(alerta).toHaveTextContent("El servicio no responde.");
  });
});
