import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";

describe("Button", () => {
  it("shows its text and carries the given data-testid", () => {
    render(<Button testId="estado-reintentar">Reintentar</Button>);
    expect(screen.getByTestId("estado-reintentar")).toHaveTextContent("Reintentar");
  });

  it("calls onClick", async () => {
    const onClick = vi.fn();
    render(<Button testId="x-boton" onClick={onClick}>Ir</Button>);
    await userEvent.click(screen.getByTestId("x-boton"));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("does not call onClick while loading and announces it with aria-busy", async () => {
    const onClick = vi.fn();
    render(<Button testId="x-boton" loading onClick={onClick}>Ir</Button>);
    const button = screen.getByTestId("x-boton");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });
});
