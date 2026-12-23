import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ErrorMessage } from "./ErrorMessage";

describe("ErrorMessage", () => {
  it("announces the message as an alert", () => {
    render(<ErrorMessage testId="estado-error">El servicio no responde.</ErrorMessage>);
    const alert = screen.getByRole("alert");
    expect(alert).toBe(screen.getByTestId("estado-error"));
    expect(alert).toHaveTextContent("El servicio no responde.");
  });
});
