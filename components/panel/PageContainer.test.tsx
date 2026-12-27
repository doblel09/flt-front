import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { PageContainer } from "./PageContainer";

describe("PageContainer and controls (026.5, RSP-04 y RSP-05)", () => {
  it("centers the content with a maximum width of 1200 px", () => {
    render(<PageContainer><p>Contenido</p></PageContainer>);
    expect(screen.getByTestId("panel-contenido")).toHaveClass("mx-auto", "w-full", "max-w-[1200px]");
  });

  it("buttons, even the compact ones, are at least 44 px tall on a phone", () => {
    render(
      <>
        <Button testId="x-normal">Guardar</Button>
        <Button testId="x-compacto" compact>Salir</Button>
      </>,
    );
    expect(screen.getByTestId("x-normal")).toHaveClass("min-h-[52px]");
    expect(screen.getByTestId("x-compacto")).toHaveClass("min-h-11");
  });

  it("text fields are at least 44 px tall", () => {
    render(<Field testId="x-campo" label="Nombre" />);
    expect(screen.getByTestId("x-campo")).toHaveClass("h-12");
  });
});
