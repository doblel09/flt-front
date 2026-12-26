import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { OrderNoticeDto } from "@/lib/api/types";
import { OrderNoticeCard } from "./OrderNoticeCard";

const api = vi.hoisted(() => ({ getOrderNotice: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const notice = (change: Partial<OrderNoticeDto> = {}): OrderNoticeDto => ({ status: "Pending", attempts: 0, lastAttemptAt: null, sentAt: null, ...change });

beforeEach(() => {
  api.getOrderNotice.mockReset();
});

describe("OrderNoticeCard (028.6, AVI-08)", () => {
  it("shows a skeleton while loading, with its own accessible name", () => {
    api.getOrderNotice.mockReturnValue(new Promise(() => {}));
    render(<OrderNoticeCard orderId="o1" />);

    expect(screen.getByTestId("aviso-cargando")).toHaveAttribute("role", "status");
    expect(screen.getByTestId("aviso-cargando")).toHaveAccessibleName("Cargando el aviso");
    expect(screen.getByRole("heading", { name: "Aviso por WhatsApp" })).toBeInTheDocument();
    expect(api.getOrderNotice).toHaveBeenCalledWith("o1");
  });

  it("Pending: says it will be sent soon, with 0 attempts and no last attempt", async () => {
    api.getOrderNotice.mockResolvedValue(notice());
    render(<OrderNoticeCard orderId="o1" />);

    expect(await screen.findByTestId("aviso-estado")).toHaveTextContent("Pendiente");
    expect(screen.getByTestId("aviso-tarjeta")).toHaveTextContent("Se enviará en unos minutos.");
    expect(screen.getByTestId("aviso-intentos")).toHaveTextContent("0 intentos");
    expect(screen.getByTestId("aviso-fecha")).toHaveTextContent("Aún sin intentos");
    expect(screen.getByTestId("aviso-tarjeta")).toHaveTextContent("El aviso no incluye datos personales.");
    expect(screen.queryByTestId("aviso-cargando")).not.toBeInTheDocument();
  });

  it("Pending after a failed try: shows the attempts and the last attempt in Santo Domingo time", async () => {
    api.getOrderNotice.mockResolvedValue(notice({ attempts: 2, lastAttemptAt: "2026-12-26T14:42:00Z" }));
    render(<OrderNoticeCard orderId="o1" />);

    expect(await screen.findByTestId("aviso-intentos")).toHaveTextContent("2 intentos");
    expect(screen.getByTestId("aviso-fecha")).toHaveTextContent("26 dic 2026, 10:42 a. m.");
  });

  it("Sent: shows the date of sending with the time zone and «1 intento»", async () => {
    api.getOrderNotice.mockResolvedValue(notice({ status: "Sent", attempts: 1, lastAttemptAt: "2026-12-26T14:42:30Z", sentAt: "2026-12-26T14:42:30Z" }));
    render(<OrderNoticeCard orderId="o1" />);

    expect(await screen.findByTestId("aviso-estado")).toHaveTextContent("Enviado");
    expect(screen.getByTestId("aviso-tarjeta")).toHaveTextContent("Enviado el 26 dic 2026, 10:42 a. m. (hora de Santo Domingo).");
    expect(screen.getByTestId("aviso-intentos")).toHaveTextContent("1 intento");
    expect(screen.getByTestId("aviso-intentos")).not.toHaveTextContent("1 intentos");
    expect(screen.getByTestId("aviso-fecha")).toHaveTextContent("26 dic 2026, 10:42 a. m.");
  });

  it("Sent: the afternoon is p. m. and a UTC time past midnight shows the previous local day", async () => {
    api.getOrderNotice.mockResolvedValue(notice({ status: "Sent", attempts: 1, lastAttemptAt: "2026-12-27T03:05:00Z", sentAt: "2026-12-27T03:05:00Z" }));
    render(<OrderNoticeCard orderId="o1" />);

    expect(await screen.findByTestId("aviso-fecha")).toHaveTextContent("26 dic 2026, 11:05 p. m.");
  });

  it("Failed: says how many attempts and to write to the customer from the business number", async () => {
    api.getOrderNotice.mockResolvedValue(notice({ status: "Failed", attempts: 6, lastAttemptAt: "2026-12-26T15:58:00Z" }));
    render(<OrderNoticeCard orderId="o1" />);

    expect(await screen.findByTestId("aviso-estado")).toHaveTextContent("Fallido");
    expect(screen.getByTestId("aviso-tarjeta")).toHaveTextContent("No se pudo enviar después de 6 intentos. Escribe al cliente por WhatsApp desde el número del negocio.");
    expect(screen.getByTestId("aviso-intentos")).toHaveTextContent("6 intentos");
    expect(screen.getByTestId("aviso-fecha")).toHaveTextContent("26 dic 2026, 11:58 a. m.");
  });

  it("Not configured: explains it without a date and says orders work anyway", async () => {
    api.getOrderNotice.mockResolvedValue(notice({ status: "NotConfigured" }));
    render(<OrderNoticeCard orderId="o1" />);

    expect(await screen.findByTestId("aviso-estado")).toHaveTextContent("No configurado");
    expect(screen.getByTestId("aviso-tarjeta")).toHaveTextContent("El aviso no está configurado en este servidor.");
    expect(screen.getByTestId("aviso-tarjeta")).toHaveTextContent("Sin la dirección del aviso configurada, no se envía nada. Las órdenes funcionan igual.");
    expect(screen.getByTestId("aviso-intentos")).toHaveTextContent("0 intentos");
    expect(screen.getByTestId("aviso-fecha")).toHaveTextContent("Sin intentos");
  });

  it("every state has an icon and its text (never color alone) and offers no resend button", async () => {
    for (const status of ["Pending", "Sent", "Failed", "NotConfigured"] as const) {
      api.getOrderNotice.mockResolvedValue(notice({ status, attempts: 1, lastAttemptAt: "2026-12-26T14:42:00Z", sentAt: status === "Sent" ? "2026-12-26T14:42:00Z" : null }));
      const { unmount } = render(<OrderNoticeCard orderId="o1" />);
      const badge = await screen.findByTestId("aviso-estado");

      expect(badge.querySelector("svg[aria-hidden='true']")).not.toBeNull();
      expect(badge.textContent?.trim().length).toBeGreaterThan(0);
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      unmount();
    }
  });

  it("shows no personal data, address or secret: only what the DTO carries", async () => {
    api.getOrderNotice.mockResolvedValue({ ...notice({ status: "Failed", attempts: 3, lastAttemptAt: "2026-12-26T14:42:00Z" }), url: "https://n8n.example/hook", error: "timeout" } as OrderNoticeDto);
    render(<OrderNoticeCard orderId="o1" />);

    const card = await screen.findByTestId("aviso-tarjeta");
    expect(card).not.toHaveTextContent(/n8n|https?:|timeout|@|809/);
  });

  it("a 404 AVISO_NO_ENCONTRADO renders nothing, with no visible error", async () => {
    api.getOrderNotice.mockRejectedValue(new ApiError("AVISO_NO_ENCONTRADO", "No hay aviso."));
    const { container } = render(<OrderNoticeCard orderId="o1" />);

    await waitFor(() => expect(screen.queryByTestId("aviso-cargando")).not.toBeInTheDocument());
    expect(screen.queryByTestId("aviso-tarjeta")).not.toBeInTheDocument();
    expect(screen.queryByTestId("aviso-error")).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });

  it("another error shows the message as an alert and «Reintentar» asks again until it loads", async () => {
    api.getOrderNotice.mockRejectedValueOnce(new ApiError("ERROR_DESCONOCIDO", "Falló.")).mockResolvedValueOnce(notice({ status: "Sent", attempts: 1, lastAttemptAt: "2026-12-26T14:42:00Z", sentAt: "2026-12-26T14:42:00Z" }));
    render(<OrderNoticeCard orderId="o1" />);

    const error = await screen.findByTestId("aviso-error");
    expect(error).toHaveAttribute("role", "alert");
    expect(error).toHaveTextContent("No se pudo cargar el estado del aviso.");
    expect(screen.getByTestId("aviso-tarjeta")).toHaveTextContent("Aviso por WhatsApp");

    await userEvent.click(screen.getByTestId("aviso-reintentar"));

    expect(await screen.findByTestId("aviso-estado")).toHaveTextContent("Enviado");
    expect(screen.queryByTestId("aviso-error")).not.toBeInTheDocument();
    expect(api.getOrderNotice).toHaveBeenCalledTimes(2);
  });

  it("a network failure also shows the error with «Reintentar»", async () => {
    api.getOrderNotice.mockRejectedValue(new TypeError("fetch failed"));
    render(<OrderNoticeCard orderId="o1" />);

    expect(await screen.findByTestId("aviso-error")).toHaveTextContent("No se pudo cargar el estado del aviso.");
    expect(screen.getByTestId("aviso-reintentar")).toBeInTheDocument();
  });

  it("asks again when the order changes", async () => {
    api.getOrderNotice.mockResolvedValue(notice());
    const { rerender } = render(<OrderNoticeCard orderId="o1" />);
    await screen.findByTestId("aviso-estado");

    rerender(<OrderNoticeCard orderId="o2" />);

    await waitFor(() => expect(api.getOrderNotice).toHaveBeenCalledWith("o2"));
  });
});
