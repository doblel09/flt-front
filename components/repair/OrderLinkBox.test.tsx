import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContactNote, OrderLinkBox } from "./OrderLinkBox";

const URL_TEXT = `${window.location.origin}/mi-orden/k7Qx2mP9`;

function setClipboard(value: unknown) {
  Object.defineProperty(window.navigator, "clipboard", { value, configurable: true });
}

beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
afterEach(() => {
  vi.useRealTimers();
  setClipboard(undefined);
});

describe("OrderLinkBox — enlace de la orden (REP-08)", () => {
  it("shows the title, the private link visible in the box and «Copiar enlace»", () => {
    render(<OrderLinkBox prefix="confirmar" trackingCode="k7Qx2mP9" />);

    expect(screen.getByTestId("confirmar-listo-enlace")).toHaveTextContent("Guarda este enlace para ver tu orden");
    expect(screen.getByTestId("confirmar-listo-enlace-url")).toHaveTextContent(URL_TEXT);
    expect(screen.getByTestId("confirmar-listo-copiar")).toHaveTextContent("Copiar enlace");
    expect(screen.getByTestId("confirmar-listo-copiado")).toHaveTextContent("Lo necesitas para volver a ver tu orden.");
  });

  it("copies the link, says «Enlace copiado» for 4 seconds and then goes back to «Copiar enlace»", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    render(<OrderLinkBox prefix="confirmacion" trackingCode="k7Qx2mP9" />);

    await act(async () => {
      fireEvent.click(screen.getByTestId("confirmacion-listo-copiar"));
    });

    expect(writeText).toHaveBeenCalledWith(URL_TEXT);
    expect(screen.getByTestId("confirmacion-listo-copiar")).toHaveTextContent("Enlace copiado");
    expect(screen.getByTestId("confirmacion-listo-copiado")).toHaveTextContent("Copiado. Puedes pegarlo en tus notas o en un mensaje.");

    await act(async () => {
      vi.advanceTimersByTime(3900);
    });
    expect(screen.getByTestId("confirmacion-listo-copiar")).toHaveTextContent("Enlace copiado");

    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByTestId("confirmacion-listo-copiar")).toHaveTextContent("Copiar enlace");
    expect(screen.getByTestId("confirmacion-listo-copiado")).not.toHaveTextContent("Copiado.");
  });

  it("when the browser has no clipboard, says so and keeps the link visible", async () => {
    setClipboard(undefined);
    render(<OrderLinkBox prefix="confirmar" trackingCode="k7Qx2mP9" />);

    await act(async () => {
      fireEvent.click(screen.getByTestId("confirmar-listo-copiar"));
    });

    expect(screen.getByTestId("confirmar-listo-copiado")).toHaveTextContent("No pudimos copiarlo. Selecciona el enlace y cópialo.");
    expect(screen.getByTestId("confirmar-listo-copiar")).toHaveTextContent("Copiar enlace");
    expect(screen.getByTestId("confirmar-listo-enlace-url")).toHaveTextContent(URL_TEXT);
  });

  it("when copying fails, says so and keeps the link visible", async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error("denegado")) });
    render(<OrderLinkBox prefix="confirmar" trackingCode="k7Qx2mP9" />);

    await act(async () => {
      fireEvent.click(screen.getByTestId("confirmar-listo-copiar"));
    });

    expect(screen.getByTestId("confirmar-listo-copiado")).toHaveTextContent("No pudimos copiarlo. Selecciona el enlace y cópialo.");
    expect(screen.getByTestId("confirmar-listo-enlace-url")).toBeVisible();
  });
});

describe("ContactNote", () => {
  it("with an email says the details were sent there", () => {
    render(<ContactNote prefix="confirmar" email="ana@correo.com" phone="8095550100" />);
    expect(screen.getByTestId("confirmar-listo-contacto")).toHaveTextContent("Te mandamos los detalles a ana@correo.com.");
  });

  it("without an email says we will write by WhatsApp to the formatted number", () => {
    render(<ContactNote prefix="confirmar" email={null} phone="809-555-0100" />);
    expect(screen.getByTestId("confirmar-listo-contacto")).toHaveTextContent("Te escribiremos por WhatsApp al número 809 555 0100.");
  });
});
