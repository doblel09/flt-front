import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Boton } from "./Boton";

describe("Boton", () => {
  it("muestra su texto y lleva el data-testid indicado", () => {
    render(<Boton testId="estado-reintentar">Reintentar</Boton>);
    expect(screen.getByTestId("estado-reintentar")).toHaveTextContent("Reintentar");
  });

  it("llama a onClick", async () => {
    const onClick = vi.fn();
    render(<Boton testId="x-boton" onClick={onClick}>Ir</Boton>);
    await userEvent.click(screen.getByTestId("x-boton"));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("no llama a onClick si está cargando y avisa con aria-busy", async () => {
    const onClick = vi.fn();
    render(<Boton testId="x-boton" cargando onClick={onClick}>Ir</Boton>);
    const boton = screen.getByTestId("x-boton");
    await userEvent.click(boton);
    expect(onClick).not.toHaveBeenCalled();
    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute("aria-busy", "true");
  });
});
