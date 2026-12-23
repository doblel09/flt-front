import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { RecoverForm } from "./RecoverForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const requestPasswordLink = vi.fn();
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  requestPasswordLink: (...a: unknown[]) => requestPasswordLink(...a),
}));

afterEach(() => [push, requestPasswordLink].forEach((m) => m.mockReset()));

describe("RecoverForm", () => {
  it("asks for the email, offers to send the link and to go back", () => {
    render(<RecoverForm />);

    expect(screen.getByLabelText("Correo")).toHaveAttribute("type", "email");
    expect(screen.getByTestId("contrasena-enviar")).toHaveTextContent("Enviar enlace");
    expect(screen.getByTestId("contrasena-volver")).toHaveTextContent("Volver a entrar");
    expect(screen.getByTestId("contrasena-volver")).toHaveAttribute("href", "/acceso");
    expect(screen.getByTestId("contrasena-explicacion")).toHaveTextContent(
      "Escribe el correo con el que entras al panel. Te enviaremos un enlace para crear una nueva.",
    );
  });

  it("does not ask the API without an email", async () => {
    render(<RecoverForm />);

    await userEvent.click(screen.getByTestId("contrasena-enviar"));

    expect(screen.getByTestId("contrasena-error")).toHaveTextContent("Escribe tu correo.");
    expect(requestPasswordLink).not.toHaveBeenCalled();
  });

  it("sends the trimmed email and goes to the «link sent» screen", async () => {
    requestPasswordLink.mockResolvedValue(undefined);
    render(<RecoverForm />);

    await userEvent.type(screen.getByTestId("contrasena-correo"), "  t@flt.example ");
    await userEvent.click(screen.getByTestId("contrasena-enviar"));

    expect(requestPasswordLink).toHaveBeenCalledWith("t@flt.example");
    expect(push).toHaveBeenCalledWith("/acceso/recuperar/enviado");
  });

  it("can be sent with the Enter key", async () => {
    requestPasswordLink.mockResolvedValue(undefined);
    render(<RecoverForm />);

    await userEvent.type(screen.getByTestId("contrasena-correo"), "t@flt.example{Enter}");

    expect(requestPasswordLink).toHaveBeenCalledWith("t@flt.example");
  });

  it("shows the API's message and stays on the form when the request fails", async () => {
    requestPasswordLink.mockRejectedValue(new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo."));
    render(<RecoverForm />);

    await userEvent.type(screen.getByTestId("contrasena-correo"), "t@flt.example");
    await userEvent.click(screen.getByTestId("contrasena-enviar"));

    expect(await screen.findByTestId("contrasena-error")).toHaveTextContent("No hay conexión con el servicio");
    expect(push).not.toHaveBeenCalled();
  });

  it("shows a generic Spanish message for an unexpected error", async () => {
    requestPasswordLink.mockRejectedValue(new Error("boom"));
    render(<RecoverForm />);

    await userEvent.type(screen.getByTestId("contrasena-correo"), "t@flt.example");
    await userEvent.click(screen.getByTestId("contrasena-enviar"));

    expect(await screen.findByTestId("contrasena-error")).toHaveTextContent("Ocurrió un error inesperado");
  });

  it("disables the button while it sends so the link is not asked for twice", async () => {
    requestPasswordLink.mockReturnValue(new Promise(() => {}));
    render(<RecoverForm />);

    await userEvent.type(screen.getByTestId("contrasena-correo"), "t@flt.example");
    await userEvent.click(screen.getByTestId("contrasena-enviar"));

    expect(screen.getByTestId("contrasena-enviar")).toBeDisabled();
    await userEvent.click(screen.getByTestId("contrasena-enviar"));
    expect(requestPasswordLink).toHaveBeenCalledTimes(1);
  });
});
