import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setViewport } from "@/test-utils/viewport";
import { UsersView } from "./UsersView";
import { ApiError } from "@/lib/api/client";
import type { UserListItemDto } from "@/lib/api/types";

const { getUsers, setUserStatus } = vi.hoisted(() => ({ getUsers: vi.fn(), setUserStatus: vi.fn() }));
vi.mock("@/lib/api/client", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api/client")>()), getUsers, setUserStatus }));

const admin: UserListItemDto = { id: "a1", name: "Rosa Méndez", email: "administrador@ejemplo.com", role: "Administrator", isActive: true, isCurrent: true };
const technician: UserListItemDto = { id: "b2", name: "Pedro Santana", email: "tecnico@ejemplo.com", role: "Technician", isActive: true, isCurrent: false };
const salesperson: UserListItemDto = { id: "c3", name: "Carla Núñez", email: "vendedor@ejemplo.com", role: "Salesperson", isActive: false, isCurrent: false };

beforeEach(() => {
  getUsers.mockReset().mockResolvedValue([admin, technician, salesperson]);
  setUserStatus.mockReset();
});

/** Desde 768 px la lista es una tabla; en celular, tarjetas (026.5). */
async function open(width = 1280) {
  setViewport(width);
  render(<UsersView />);
  await screen.findByTestId(width >= 768 ? "usuarios-tabla" : "usuarios-tarjeta-b2");
}

describe("UsersView", () => {
  it("shows a loading state first", () => {
    getUsers.mockReturnValue(new Promise(() => {}));
    render(<UsersView />);

    expect(screen.getByTestId("usuarios-cargando")).toHaveTextContent("Cargando");
  });

  it("shows the title, the explanation and the link to change my password", async () => {
    await open();

    expect(screen.getByTestId("usuarios-titulo")).toHaveTextContent("Usuarios");
    expect(screen.getByTestId("usuarios-intro")).toHaveTextContent("Solo el administrador. Quien está desactivado no puede entrar al panel.");
    expect(screen.getByTestId("usuarios-cambiar-contrasena")).toHaveTextContent("Cambiar mi contraseña");
    expect(screen.getByTestId("usuarios-cambiar-contrasena")).toHaveAttribute("href", "/acceso/recuperar");
  });

  it("lists each user with name, email, role and state in the table", async () => {
    await open();

    const headers = within(screen.getByTestId("usuarios-tabla")).getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(["Usuario", "Rol", "Estado", "Acceso"]);
    const row = within(screen.getByTestId("usuarios-fila-b2"));
    expect(row.getByText("Pedro Santana")).toBeInTheDocument();
    expect(row.getByText("tecnico@ejemplo.com")).toBeInTheDocument();
    expect(row.getByText("Técnico")).toBeInTheDocument();
    expect(row.getByText("Activo")).toHaveClass("text-verde");
    expect(within(screen.getByTestId("usuarios-fila-c3")).getByText("Desactivado")).toHaveClass("text-gris");
    expect(within(screen.getByTestId("usuarios-fila-c3")).getByText("Vendedor")).toBeInTheDocument();
  });

  it("marks the current user with «(tú)»", async () => {
    await open();

    expect(within(screen.getByTestId("usuarios-fila-a1")).getByText("(tú)")).toBeInTheDocument();
    expect(within(screen.getByTestId("usuarios-fila-b2")).queryByText("(tú)")).not.toBeInTheDocument();
  });

  it("gives the administrator no button, only the explanation", async () => {
    await open();

    const row = within(screen.getByTestId("usuarios-fila-a1"));
    expect(row.getByText("Es el único administrador activo. No se puede desactivar.")).toBeInTheDocument();
    expect(row.queryByRole("button")).not.toBeInTheDocument();
  });

  it("offers «Desactivar» to an active user and «Activar» to a deactivated one, with accessible names", async () => {
    await open();

    expect(within(screen.getByTestId("usuarios-fila-b2")).getByRole("button", { name: "Desactivar a Pedro Santana" })).toHaveTextContent("Desactivar");
    expect(within(screen.getByTestId("usuarios-fila-c3")).getByRole("button", { name: "Activar a Carla Núñez" })).toHaveTextContent("Activar");
  });

  it("on a phone renders one card per user, with the same data and actions, and no table", async () => {
    await open(360);
    expect(screen.queryByTestId("usuarios-tabla")).not.toBeInTheDocument();
    expect(screen.getByTestId("usuarios-tarjeta-desactivar-b2")).toHaveTextContent("Desactivar");
    expect(screen.getByTestId("usuarios-tarjeta-activar-c3")).toHaveTextContent("Activar");

    const card = within(screen.getByTestId("usuarios-tarjeta-b2"));
    expect(card.getByText("Pedro Santana")).toBeInTheDocument();
    expect(card.getByText("tecnico@ejemplo.com")).toBeInTheDocument();
    expect(card.getByText("Técnico")).toBeInTheDocument();
    expect(card.getByText("Activo")).toBeInTheDocument();
    expect(within(screen.getByTestId("usuarios-tarjeta-a1")).getByText("Es el único administrador activo. No se puede desactivar.")).toBeInTheDocument();
    expect(within(screen.getByTestId("usuarios-tarjeta-c3")).getByText("Desactivado")).toBeInTheDocument();
  });

  it("asks for confirmation before deactivating, in a modal dialog", async () => {
    await open();

    await userEvent.click(screen.getByTestId("usuarios-desactivar-b2"));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(within(dialog).getByRole("heading")).toHaveTextContent("¿Desactivar a Pedro Santana?");
    expect(dialog).toHaveTextContent("Su sesión se cerrará de inmediato y no podrá entrar al panel.");
    expect(dialog).toHaveTextContent("No se borra nada de lo que registró. Puedes activarlo otra vez cuando quieras.");
    expect(within(dialog).getByTestId("usuarios-confirmar")).toHaveTextContent("Desactivar");
    expect(within(dialog).getByTestId("usuarios-cancelar")).toHaveTextContent("Cancelar");
    expect(setUserStatus).not.toHaveBeenCalled();
  });

  it("puts the focus on «Cancelar» so Enter does not deactivate by accident", async () => {
    await open();

    await userEvent.click(screen.getByTestId("usuarios-desactivar-b2"));

    expect(screen.getByTestId("usuarios-cancelar")).toHaveFocus();
  });

  it("cancelling, or pressing Escape, closes the dialog without changing anything", async () => {
    await open();

    await userEvent.click(screen.getByTestId("usuarios-desactivar-b2"));
    await userEvent.click(screen.getByTestId("usuarios-cancelar"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("usuarios-desactivar-b2"));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(setUserStatus).not.toHaveBeenCalled();
  });

  it("confirming deactivates, closes the dialog, announces it and updates the row", async () => {
    setUserStatus.mockResolvedValue({ ...technician, isActive: false });
    await open();

    await userEvent.click(screen.getByTestId("usuarios-desactivar-b2"));
    await userEvent.click(screen.getByTestId("usuarios-confirmar"));

    expect(setUserStatus).toHaveBeenCalledWith("b2", false);
    expect(await screen.findByTestId("usuarios-aviso")).toHaveTextContent("Pedro Santana ya no puede entrar al panel.");
    expect(screen.getByTestId("usuarios-aviso")).toHaveAttribute("role", "status");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("usuarios-fila-b2")).getByText("Desactivado")).toBeInTheDocument();
    expect(within(screen.getByTestId("usuarios-fila-b2")).getByRole("button", { name: "Activar a Pedro Santana" })).toBeInTheDocument();
  });

  it("activating needs no confirmation: it changes at once and announces it", async () => {
    setUserStatus.mockResolvedValue({ ...salesperson, isActive: true });
    await open();

    await userEvent.click(screen.getByTestId("usuarios-activar-c3"));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(setUserStatus).toHaveBeenCalledWith("c3", true);
    expect(await screen.findByTestId("usuarios-aviso")).toHaveTextContent("Carla Núñez ya puede entrar al panel.");
    expect(within(screen.getByTestId("usuarios-fila-c3")).getByText("Activo")).toBeInTheDocument();
  });

  it("shows the API's message when the change is refused and leaves the row as it was", async () => {
    setUserStatus.mockRejectedValue(new ApiError("ADMINISTRADOR_NO_DESACTIVABLE", "El administrador no se puede desactivar."));
    await open();

    await userEvent.click(screen.getByTestId("usuarios-desactivar-b2"));
    await userEvent.click(screen.getByTestId("usuarios-confirmar"));

    expect(await screen.findByTestId("usuarios-error-accion")).toHaveTextContent("El administrador no se puede desactivar.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByTestId("usuarios-aviso")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("usuarios-fila-b2")).getByText("Activo")).toBeInTheDocument();
  });

  it("a new action clears the previous notice", async () => {
    setUserStatus.mockResolvedValueOnce({ ...technician, isActive: false }).mockResolvedValueOnce({ ...salesperson, isActive: true });
    await open();
    await userEvent.click(screen.getByTestId("usuarios-desactivar-b2"));
    await userEvent.click(screen.getByTestId("usuarios-confirmar"));
    await screen.findByTestId("usuarios-aviso");

    await userEvent.click(screen.getByTestId("usuarios-activar-c3"));

    expect(await screen.findByText("Carla Núñez ya puede entrar al panel.")).toBeInTheDocument();
    expect(screen.queryByText("Pedro Santana ya no puede entrar al panel.")).not.toBeInTheDocument();
  });

  it("blocks a second click while the change is in progress", async () => {
    setUserStatus.mockReturnValue(new Promise(() => {}));
    await open();

    await userEvent.click(screen.getByTestId("usuarios-activar-c3"));

    expect(screen.getByTestId("usuarios-activar-c3")).toBeDisabled();
    expect(setUserStatus).toHaveBeenCalledTimes(1);
  });

  it("shows the API's message and lets the person retry when the list fails", async () => {
    getUsers.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio.")).mockResolvedValueOnce([admin]);
    setViewport(1280);
    render(<UsersView />);

    expect(await screen.findByTestId("usuarios-error")).toHaveTextContent("No hay conexión con el servicio.");
    await userEvent.click(screen.getByTestId("usuarios-reintentar"));

    expect(await screen.findByTestId("usuarios-tabla")).toBeInTheDocument();
    expect(screen.queryByTestId("usuarios-error")).not.toBeInTheDocument();
  });

  it("never shows anything technical", async () => {
    await open();

    expect(document.body.textContent).not.toMatch(/Administrator|Technician|Salesperson|isActive|exception/i);
  });
});
