import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setViewport } from "@/test-utils/viewport";
import { FailedEmailsView } from "./FailedEmailsView";
import { ApiError } from "@/lib/api/client";
import type { FailedEmailDto } from "@/lib/api/types";

const { getFailedEmails } = vi.hoisted(() => ({ getFailedEmails: vi.fn() }));
vi.mock("@/lib/api/client", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api/client")>()), getFailedEmails }));

// Reloj fijo (solo la fecha, los temporizadores siguen reales): 10 de marzo, 5:00 p. m. en Santo Domingo.
const NOW = new Date("2026-03-10T21:00:00Z");

const failures: FailedEmailDto[] = [
  { id: "a1", template: "CreatePassword", recipient: "tecnico@ejemplo.com", reason: "El servidor de correo no respondió", attempts: 6, lastAttemptAt: "2026-03-10T20:32:00Z" },
  { id: "b2", template: "PasswordChanged", recipient: "vendedor@ejemplo.com", reason: "La dirección no existe", attempts: 6, lastAttemptAt: "2026-03-09T22:05:00Z" },
];

beforeEach(() => {
  setViewport(1280); // tabla; las pruebas de celular fijan 360
  getFailedEmails.mockReset();
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});
afterEach(() => vi.useRealTimers());

describe("FailedEmailsView", () => {
  it("shows a loading state first", () => {
    getFailedEmails.mockReturnValue(new Promise(() => {}));
    render(<FailedEmailsView />);
    expect(screen.getByTestId("correos-cargando")).toHaveTextContent("Cargando");
  });

  it("shows the title, the explanation and the link back to Hoy", async () => {
    getFailedEmails.mockResolvedValue(failures);
    render(<FailedEmailsView />);

    expect(await screen.findByTestId("correos-tabla")).toBeInTheDocument();
    expect(screen.getByTestId("correos-titulo")).toHaveTextContent("Correos no enviados");
    expect(screen.getByTestId("correos-intro")).toHaveTextContent("Ya no se volverán a intentar. Avisa a cada persona por otro medio o repite la acción que los generó.");
    const back = screen.getByTestId("correos-volver");
    expect(back).toHaveTextContent("Volver a Hoy");
    expect(back).toHaveAttribute("href", "/panel");
  });

  it("lists each failure in the table with its template, recipient, reason, attempts and last attempt", async () => {
    getFailedEmails.mockResolvedValue(failures);
    render(<FailedEmailsView />);

    const first = within(await screen.findByTestId("correos-fila-a1"));
    expect(first.getByText("Crear contraseña")).toBeInTheDocument();
    expect(first.getByText("tecnico@ejemplo.com")).toBeInTheDocument();
    expect(first.getByText("El servidor de correo no respondió")).toHaveClass("text-rojo");
    expect(first.getByText("6")).toBeInTheDocument();
    expect(first.getByText("Hoy, 4:32 p. m.")).toBeInTheDocument();

    const second = within(screen.getByTestId("correos-fila-b2"));
    expect(second.getByText("Contraseña cambiada")).toBeInTheDocument();
    expect(second.getByText("La dirección no existe")).toBeInTheDocument();
    expect(second.getByText("Ayer, 6:05 p. m.")).toBeInTheDocument();

    const headers = within(screen.getByTestId("correos-tabla")).getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(["Correo", "Para", "Motivo", "Intentos", "Último intento"]);
  });

  it("on a phone renders one card per failure, with the same data, and no table", async () => {
    setViewport(360);
    getFailedEmails.mockResolvedValue(failures);
    render(<FailedEmailsView />);

    const card = within(await screen.findByTestId("correos-tarjeta-a1"));
    expect(card.getByText("Crear contraseña")).toBeInTheDocument();
    expect(card.getByText("tecnico@ejemplo.com")).toBeInTheDocument();
    expect(card.getByText("El servidor de correo no respondió")).toHaveClass("text-rojo");
    expect(card.getByText("6 intentos. Hoy, 4:32 p. m.")).toBeInTheDocument();
    expect(screen.getByTestId("correos-tarjeta-b2")).toBeInTheDocument();
    expect(screen.queryByTestId("correos-tabla")).not.toBeInTheDocument();
  });

  it("says the list is limited to the 50 most recent and that only the administrator sees it", async () => {
    getFailedEmails.mockResolvedValue(failures);
    render(<FailedEmailsView />);

    expect(await screen.findByTestId("correos-pie")).toHaveTextContent("Se muestran los 50 más recientes. Solo el administrador ve esta página.");
  });

  it("shows the «all sent» card when there are no failures, without the explanation or the table", async () => {
    getFailedEmails.mockResolvedValue([]);
    render(<FailedEmailsView />);

    const empty = await screen.findByTestId("correos-vacio");
    expect(empty).toHaveTextContent("Todos los correos salieron");
    expect(empty).toHaveTextContent("Si alguno falla después de varios intentos, aparecerá aquí.");
    expect(screen.queryByTestId("correos-tabla")).not.toBeInTheDocument();
    expect(screen.queryByTestId("correos-intro")).not.toBeInTheDocument();
    expect(screen.getByTestId("correos-titulo")).toHaveTextContent("Correos no enviados");
  });

  it("shows the API's message and lets the person retry", async () => {
    getFailedEmails.mockRejectedValueOnce(new ApiError("ERROR_DESCONOCIDO", "No hay conexión con el servicio."));
    getFailedEmails.mockResolvedValueOnce(failures);
    render(<FailedEmailsView />);

    expect(await screen.findByTestId("correos-error")).toHaveTextContent("No hay conexión con el servicio.");
    await userEvent.click(screen.getByTestId("correos-reintentar"));

    expect(await screen.findByTestId("correos-tabla")).toBeInTheDocument();
    expect(screen.queryByTestId("correos-error")).not.toBeInTheDocument();
  });

  it("shows a generic Spanish message for an unexpected error", async () => {
    getFailedEmails.mockRejectedValue(new Error("boom"));
    render(<FailedEmailsView />);

    expect(await screen.findByTestId("correos-error")).toHaveTextContent("Ocurrió un error inesperado");
  });

  it("never shows anything technical", async () => {
    getFailedEmails.mockResolvedValue(failures);
    render(<FailedEmailsView />);
    await screen.findByTestId("correos-tabla");

    expect(document.body.textContent).not.toMatch(/exception|stack|smtp|CreatePassword|PasswordChanged/i);
  });

  it("asks the API only once on load", async () => {
    getFailedEmails.mockResolvedValue(failures);
    render(<FailedEmailsView />);
    await screen.findByTestId("correos-tabla");

    expect(getFailedEmails).toHaveBeenCalledTimes(1);
  });
});
