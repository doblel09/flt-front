import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setViewport } from "@/test-utils/viewport";
import { ChatbotKeySection } from "./ChatbotKeySection";
import { ApiError } from "@/lib/api/client";
import type { ApiKeyCreatedDto, ApiKeyDto } from "@/lib/api/types";

const { getApiKeys, createApiKey, revokeApiKey } = vi.hoisted(() => ({ getApiKeys: vi.fn(), createApiKey: vi.fn(), revokeApiKey: vi.fn() }));
vi.mock("@/lib/api/client", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api/client")>()), getApiKeys, createApiKey, revokeApiKey }));

const SECRET = "flt_bot_k3F2xY9aLq7Rt0VbN4dHs8UwZc1EmJ6p";

const production: ApiKeyDto = {
  id: "k1", name: "n8n producción", prefix: "flt_bot_k3F2", isActive: true,
  createdAtUtc: "2026-12-20T15:00:00Z", lastUsedAtUtc: "2026-12-25T13:42:00Z", revokedAtUtc: null,
};
const revoked: ApiKeyDto = {
  id: "k2", name: "n8n prueba", prefix: "flt_bot_Q8mZ", isActive: false,
  createdAtUtc: "2026-12-02T15:00:00Z", lastUsedAtUtc: null, revokedAtUtc: "2026-12-10T15:00:00Z",
};
const backup: ApiKeyDto = {
  id: "k3", name: "n8n respaldo", prefix: "flt_bot_7sWd", isActive: true,
  createdAtUtc: "2026-12-24T15:00:00Z", lastUsedAtUtc: null, revokedAtUtc: null,
};
const created: ApiKeyCreatedDto = { ...backup, secret: SECRET };

function setClipboard(value: unknown) {
  Object.defineProperty(window.navigator, "clipboard", { value, configurable: true });
}

beforeEach(() => {
  getApiKeys.mockReset().mockResolvedValue([production, revoked]);
  createApiKey.mockReset().mockResolvedValue(created);
  revokeApiKey.mockReset().mockResolvedValue(undefined);
});
afterEach(() => setClipboard(undefined));

/** En celular la lista son tarjetas; desde 768 px, una tabla (026.5). */
async function open(width = 360) {
  setViewport(width);
  render(<ChatbotKeySection />);
  await screen.findByTestId("clave-fila-k1");
}

describe("ChatbotKeySection — la lista (BOT-10)", () => {
  it("shows the title, the note and a loading state first", () => {
    getApiKeys.mockReturnValue(new Promise(() => {}));
    render(<ChatbotKeySection />);

    expect(screen.getByTestId("clave-seccion")).toHaveTextContent("Clave del chatbot");
    expect(screen.getByTestId("clave-seccion")).toHaveTextContent("Solo el administrador. Es la clave que usa n8n para hablar con el sistema. El chatbot nunca entra al panel.");
    expect(screen.getByTestId("clave-cargando")).toHaveAccessibleName("Cargando");
    expect(screen.queryByTestId("clave-crear")).not.toBeInTheDocument();
  });

  it("lists each key as a card on a phone with its start, dates and state, never the secret", async () => {
    await open(360);

    const active = within(screen.getByTestId("clave-fila-k1"));
    expect(active.getByText("n8n producción")).toBeInTheDocument();
    expect(active.getByText("flt_bot_k3F2…")).toBeInTheDocument();
    expect(active.getByText("20 dic 2026")).toBeInTheDocument();
    expect(active.getByText(/^(Hoy|Ayer|\d+ de)/)).toBeInTheDocument();
    expect(active.getByText("Activa")).toHaveClass("text-verde");
    const gone = within(screen.getByTestId("clave-fila-k2"));
    expect(gone.getByText("Nunca usada")).toBeInTheDocument();
    expect(gone.getByText("Anulada")).toHaveClass("text-gris");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByTestId("clave-seccion")).not.toHaveTextContent(SECRET);
  });

  it("lists the keys in a table on a wide screen, with «Acciones» only for screen readers", async () => {
    await open(1280);

    const headers = within(screen.getByRole("table")).getAllByRole("columnheader");
    expect(headers.map((h) => h.textContent)).toEqual(["Nombre de la clave", "Inicio", "Creada", "Último uso", "Estado", "Acciones"]);
    expect(within(headers[5]).getByText("Acciones")).toHaveClass("sr-only");
    expect(within(screen.getByTestId("clave-fila-k1")).getByText("flt_bot_k3F2…")).toBeInTheDocument();
  });

  it("offers «Anular» only on active keys, with the name in its label", async () => {
    await open();

    expect(screen.getByTestId("clave-anular-k1")).toHaveTextContent("Anular");
    expect(screen.getByTestId("clave-anular-k1")).toHaveAccessibleName("Anular la clave n8n producción");
    expect(screen.queryByTestId("clave-anular-k2")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("clave-fila-k2")).queryByRole("button")).not.toBeInTheDocument();
  });

  it("says «Aún no hay una clave.» when there are none and still offers «Crear clave»", async () => {
    getApiKeys.mockResolvedValue([]);
    render(<ChatbotKeySection />);

    expect(await screen.findByTestId("clave-vacio")).toHaveTextContent("Aún no hay una clave.");
    expect(within(screen.getByTestId("clave-vacio")).getByTestId("clave-crear")).toBeEnabled();
  });

  it("shows the error with «Reintentar», which loads again", async () => {
    getApiKeys.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "x"));
    render(<ChatbotKeySection />);

    const error = await screen.findByTestId("clave-error");
    expect(error).toHaveTextContent("No se pudieron cargar las claves.");
    expect(error).toHaveTextContent("Revisa tu conexión e inténtalo de nuevo.");
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByTestId("clave-fila-k1")).toBeInTheDocument();
    expect(screen.queryByTestId("clave-error")).not.toBeInTheDocument();
    expect(getApiKeys).toHaveBeenCalledTimes(2);
  });
});

async function openSecretDialog() {
  await open();
  await userEvent.click(screen.getByTestId("clave-crear"));
  await userEvent.type(screen.getByTestId("clave-nombre"), "n8n respaldo");
  await userEvent.click(screen.getByTestId("clave-guardar"));
  await screen.findByTestId("clave-secreto");
}

describe("ChatbotKeySection — crear y ver la clave una sola vez (BOT-10)", () => {
  it("asks for the name with its help and placeholder", async () => {
    await open();
    await userEvent.click(screen.getByTestId("clave-crear"));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Crear clave" })).toBeInTheDocument();
    const input = screen.getByLabelText("Nombre de la clave");
    expect(input).toHaveAttribute("maxlength", "50");
    expect(input).toHaveAttribute("placeholder", "Ej.: n8n respaldo");
    expect(screen.getByTestId("clave-nombre-ayuda")).toHaveTextContent("Hasta 50 letras. Sirve para reconocerla en la lista.");
  });

  it("asks for the name when it is empty and does not call the API", async () => {
    await open();
    await userEvent.click(screen.getByTestId("clave-crear"));
    await userEvent.type(screen.getByTestId("clave-nombre"), "   ");
    await userEvent.click(screen.getByTestId("clave-guardar"));

    expect(screen.getByTestId("clave-nombre-error")).toHaveTextContent("Escribe el nombre de la clave.");
    expect(screen.getByTestId("clave-nombre")).toHaveAttribute("aria-invalid", "true");
    expect(createApiKey).not.toHaveBeenCalled();
  });

  it("shows the same message when the server rejects the name", async () => {
    createApiKey.mockRejectedValue(new ApiError("CLAVE_NOMBRE_INVALIDO", "El nombre no es válido.", undefined, { fields: ["name"] }));
    await open();
    await userEvent.click(screen.getByTestId("clave-crear"));
    await userEvent.type(screen.getByTestId("clave-nombre"), "n8n respaldo");
    await userEvent.click(screen.getByTestId("clave-guardar"));

    expect(await screen.findByTestId("clave-nombre-error")).toHaveTextContent("Escribe el nombre de la clave.");
  });

  it("creates the key and shows the full secret once, in its own dialog, with the warning", async () => {
    await open();
    await userEvent.click(screen.getByTestId("clave-crear"));
    await userEvent.type(screen.getByTestId("clave-nombre"), "  n8n respaldo ");
    await userEvent.click(screen.getByTestId("clave-guardar"));

    expect(createApiKey).toHaveBeenCalledWith("n8n respaldo");
    const dialog = await screen.findByRole("dialog", { name: "Clave creada" });
    expect(within(dialog).getByText("Clave del chatbot: n8n respaldo")).toBeInTheDocument();
    expect(within(dialog).getByTestId("clave-secreto")).toHaveClass("font-mono");
    expect(dialog).toHaveTextContent("No se vuelve a mostrar. Guárdala en las credenciales de n8n.");
    expect(within(dialog).getByTestId("clave-ver")).toHaveTextContent("Ver clave");
    expect(within(dialog).getByTestId("clave-copiar")).toHaveTextContent("Copiar");
    expect(within(dialog).getByTestId("clave-listo")).toHaveTextContent("Listo");
    expect(screen.queryByTestId("clave-nombre")).not.toBeInTheDocument();

    await userEvent.click(within(dialog).getByTestId("clave-ver"));
    expect(within(dialog).getByTestId("clave-secreto")).toHaveTextContent(SECRET);
  });

  it("shows the secret hidden at first: 40 dots, «Clave oculta», and the real key is nowhere in the DOM", async () => {
    await openSecretDialog();

    const box = screen.getByTestId("clave-secreto");
    expect(box).toHaveTextContent(/^•{40}$/);
    expect(box).toHaveAccessibleName("Clave oculta");
    expect(box).toHaveClass("font-mono");
    expect(document.body).not.toHaveTextContent(SECRET);
    expect(document.body.innerHTML).not.toContain(SECRET);
    expect(screen.getByTestId("clave-ver")).toHaveAttribute("aria-pressed", "false");
  });

  it("«Ver clave» shows it and «Ocultar clave» hides it again, with aria-pressed", async () => {
    await openSecretDialog();

    await userEvent.click(screen.getByTestId("clave-ver"));
    expect(screen.getByTestId("clave-secreto")).toHaveTextContent(SECRET);
    expect(screen.getByTestId("clave-ver")).toHaveTextContent("Ocultar clave");
    expect(screen.getByTestId("clave-ver")).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByTestId("clave-ver"));
    expect(screen.getByTestId("clave-secreto")).toHaveTextContent(/^•{40}$/);
    expect(screen.getByTestId("clave-ver")).toHaveTextContent("Ver clave");
    expect(screen.getByTestId("clave-ver")).toHaveAttribute("aria-pressed", "false");
    expect(document.body.innerHTML).not.toContain(SECRET);
  });

  it("puts «Ver clave» and «Copiar» in one row of equal buttons, and «Listo» below at full width", async () => {
    await openSecretDialog();

    expect(screen.getByTestId("clave-ver").parentElement).toBe(screen.getByTestId("clave-copiar").parentElement);
    expect(screen.getByTestId("clave-ver")).toHaveClass("min-h-12", "flex-1");
    expect(screen.getByTestId("clave-copiar")).toHaveClass("min-h-12", "flex-1");
    expect(screen.getByTestId("clave-listo").parentElement).not.toBe(screen.getByTestId("clave-ver").parentElement);
  });

  it("selects the whole secret with one tap once it is visible", async () => {
    await openSecretDialog();
    await userEvent.click(screen.getByTestId("clave-ver"));

    await userEvent.click(screen.getByTestId("clave-secreto"));

    expect(window.getSelection()?.toString()).toBe(SECRET);
  });

  it("after «Listo» and confirming, the list has the new key by its start and the secret is gone from the page, storage and URL", async () => {
    await openSecretDialog();
    await userEvent.click(screen.getByTestId("clave-ver"));

    await userEvent.click(screen.getByTestId("clave-listo"));
    await userEvent.click(screen.getByTestId("clave-cerrar-confirmar"));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.queryByTestId("clave-secreto")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("clave-fila-k3")).getByText("flt_bot_7sWd…")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(SECRET);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain(SECRET);
    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain(SECRET);
    expect(window.location.href).not.toContain(SECRET);
  });

  it("does not show the secret again when the dialog is closed with Escape and confirmed", async () => {
    await openSecretDialog();
    await userEvent.click(screen.getByTestId("clave-ver"));

    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("clave-cerrar-confirmar"));

    expect(screen.queryByTestId("clave-secreto")).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(SECRET);
  });

  it("asks before closing: «Listo» opens an alertdialog with the question, the text and «Volver» first", async () => {
    await openSecretDialog();

    await userEvent.click(screen.getByTestId("clave-listo"));

    const confirm = screen.getByRole("alertdialog", { name: "¿Cerrar sin guardar la clave?" });
    expect(confirm).toHaveTextContent("Si cierras, no podrás volver a ver la clave. ¿Cerrar?");
    const buttons = within(confirm).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Volver", "Cerrar de todos modos"]);
    expect(buttons[0]).toHaveAttribute("data-testid", "clave-cerrar-volver");
    expect(buttons[0]).toHaveClass("border-azul", "bg-white");
    expect(buttons[1]).toHaveAttribute("data-testid", "clave-cerrar-confirmar");
    expect(buttons[1]).toHaveClass("bg-rojo", "text-white");
    expect(buttons[0]).toHaveFocus();
    expect(screen.getByRole("dialog", { name: "Clave creada" })).toBeInTheDocument();
  });

  it("«Volver» keeps the dialog and the secret as it was, hidden or visible", async () => {
    await openSecretDialog();
    await userEvent.click(screen.getByTestId("clave-listo"));
    await userEvent.click(screen.getByTestId("clave-cerrar-volver"));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("clave-secreto")).toHaveTextContent(/^•{40}$/);
    expect(screen.getByTestId("clave-listo")).toHaveFocus();

    await userEvent.click(screen.getByTestId("clave-ver"));
    await userEvent.click(screen.getByTestId("clave-listo"));
    await userEvent.click(screen.getByTestId("clave-cerrar-volver"));

    expect(screen.getByTestId("clave-secreto")).toHaveTextContent(SECRET);
    expect(screen.getByTestId("clave-ver")).toHaveAttribute("aria-pressed", "true");
  });

  it("Escape inside the confirmation goes back to the dialog without closing it", async () => {
    await openSecretDialog();
    await userEvent.click(screen.getByTestId("clave-listo"));

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Clave creada" })).toBeInTheDocument();
    expect(screen.getByTestId("clave-secreto")).toBeInTheDocument();
  });

  it("tapping outside the dialog asks for the confirmation too and closes nothing yet", async () => {
    await openSecretDialog();
    const dialog = screen.getByTestId("clave-dialogo-secreto");

    await userEvent.click(dialog.parentElement as HTMLElement);

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByTestId("clave-secreto")).toBeInTheDocument();
  });

  it("keeps the focus inside the confirmation with Tab", async () => {
    await openSecretDialog();
    await userEvent.click(screen.getByTestId("clave-listo"));

    await userEvent.tab();
    expect(screen.getByTestId("clave-cerrar-confirmar")).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByTestId("clave-cerrar-volver")).toHaveFocus();
  });

  it("lays the confirmation buttons out stacked on a phone and side by side on a wide screen", async () => {
    await openSecretDialog();
    await userEvent.click(screen.getByTestId("clave-listo"));

    const row = screen.getByTestId("clave-cerrar-volver").parentElement as HTMLElement;
    expect(row).toHaveClass("flex-col", "min-[768px]:flex-row");
  });

  it("cancels without creating anything", async () => {
    await open();
    await userEvent.click(screen.getByTestId("clave-crear"));
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(createApiKey).not.toHaveBeenCalled();
  });
});

describe("ChatbotKeySection — copiar la clave (patrón de la 026)", () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
  afterEach(() => vi.useRealTimers());

  async function openSecret() {
    setViewport(360);
    render(<ChatbotKeySection />);
    await act(async () => {});
    fireEvent.click(screen.getByTestId("clave-crear"));
    fireEvent.change(screen.getByTestId("clave-nombre"), { target: { value: "n8n respaldo" } });
    await act(async () => {
      fireEvent.click(screen.getByTestId("clave-guardar"));
    });
  }

  it("copies it, says «Copiada» for 4 seconds and goes back to «Copiar»", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    await openSecret();

    await act(async () => {
      fireEvent.click(screen.getByTestId("clave-copiar"));
    });

    expect(writeText).toHaveBeenCalledWith(SECRET);
    expect(screen.getByTestId("clave-copiar")).toHaveTextContent("Copiada");
    expect(screen.getByTestId("clave-copiada")).toHaveTextContent("Clave copiada. Este aviso se quita a los 4 segundos.");
    expect(screen.getByTestId("clave-copiada")).toHaveAttribute("role", "status");

    await act(async () => {
      vi.advanceTimersByTime(3900);
    });
    expect(screen.getByTestId("clave-copiada")).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByTestId("clave-copiada")).not.toBeInTheDocument();
    expect(screen.getByTestId("clave-copiar")).toHaveTextContent("Copiar");
  });

  it("copies the real key while it is hidden, without showing it", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    await openSecret();

    await act(async () => {
      fireEvent.click(screen.getByTestId("clave-copiar"));
    });

    expect(writeText).toHaveBeenCalledWith(SECRET);
    expect(screen.getByTestId("clave-secreto")).toHaveTextContent(/^•{40}$/);
    expect(document.body.innerHTML).not.toContain(SECRET);
  });

  it("when the browser does not let it copy, says so and shows the secret, selectable", async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error("denegado")) });
    await openSecret();

    await act(async () => {
      fireEvent.click(screen.getByTestId("clave-copiar"));
    });

    expect(screen.getByTestId("clave-copiar-error")).toHaveTextContent("No se pudo copiar. Selecciona el texto y cópialo.");
    expect(screen.getByTestId("clave-copiar")).toHaveTextContent("Copiar");
    expect(screen.queryByTestId("clave-copiada")).not.toBeInTheDocument();
    expect(screen.getByTestId("clave-secreto")).toHaveTextContent(SECRET);
  });

  it("says the same when the browser has no clipboard", async () => {
    setClipboard(undefined);
    await openSecret();

    await act(async () => {
      fireEvent.click(screen.getByTestId("clave-copiar"));
    });

    expect(screen.getByTestId("clave-copiar-error")).toBeInTheDocument();
  });
});

describe("ChatbotKeySection — anular (BOT-10)", () => {
  it("asks for confirmation, with Cancel focused, and does nothing if cancelled", async () => {
    await open();
    await userEvent.click(screen.getByTestId("clave-anular-k1"));

    const dialog = screen.getByRole("dialog", { name: "¿Anular la clave n8n producción?" });
    expect(dialog).toHaveTextContent("El chatbot dejará de funcionar con esta clave de inmediato.");
    expect(dialog).toHaveTextContent("La clave no se puede volver a activar. Queda en la lista como Anulada.");
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(revokeApiKey).not.toHaveBeenCalled();
    expect(within(screen.getByTestId("clave-fila-k1")).getByText("Activa")).toBeInTheDocument();
  });

  it("revokes the key: it stays in the list as «Anulada», in grey and without actions", async () => {
    await open();
    await userEvent.click(screen.getByTestId("clave-anular-k1"));
    await userEvent.click(screen.getByTestId("clave-confirmar-anular"));

    expect(revokeApiKey).toHaveBeenCalledWith("k1");
    expect(await within(screen.getByTestId("clave-fila-k1")).findByText("Anulada")).toHaveClass("text-gris");
    expect(screen.queryByTestId("clave-anular-k1")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the server message when it cannot revoke", async () => {
    revokeApiKey.mockRejectedValue(new ApiError("CLAVE_NO_ENCONTRADA", "La clave no existe."));
    await open();
    await userEvent.click(screen.getByTestId("clave-anular-k1"));
    await userEvent.click(screen.getByTestId("clave-confirmar-anular"));

    expect(await screen.findByTestId("clave-error-accion")).toHaveTextContent("La clave no existe.");
    expect(within(screen.getByTestId("clave-fila-k1")).getByText("Activa")).toBeInTheDocument();
  });
});

describe("ChatbotKeySection — límite de 2 activas (BOT-10)", () => {
  it("disables «Crear clave» with two active keys and explains why", async () => {
    getApiKeys.mockResolvedValue([production, backup, revoked]);
    render(<ChatbotKeySection />);
    await screen.findByTestId("clave-fila-k1");

    const notice = screen.getByTestId("clave-limite");
    expect(notice).toHaveTextContent("Ya hay 2 claves activas. Anula una para crear otra.");
    expect(screen.getByTestId("clave-crear")).toBeDisabled();
    expect(screen.getByTestId("clave-crear")).toHaveAttribute("aria-describedby", notice.id);
  });

  it("does not show the notice with fewer than two active keys (revoked ones do not count)", async () => {
    await open();

    expect(screen.queryByTestId("clave-limite")).not.toBeInTheDocument();
    expect(screen.getByTestId("clave-crear")).toBeEnabled();
  });

  it("enables «Crear clave» again after revoking one of the two", async () => {
    getApiKeys.mockResolvedValue([production, backup]);
    render(<ChatbotKeySection />);
    await screen.findByTestId("clave-fila-k1");
    await userEvent.click(screen.getByTestId("clave-anular-k1"));
    await userEvent.click(screen.getByTestId("clave-confirmar-anular"));

    await within(screen.getByTestId("clave-fila-k1")).findByText("Anulada");
    expect(screen.queryByTestId("clave-limite")).not.toBeInTheDocument();
    expect(screen.getByTestId("clave-crear")).toBeEnabled();
  });

  it("disables it after creating the second one", async () => {
    getApiKeys.mockResolvedValue([production]);
    render(<ChatbotKeySection />);
    await screen.findByTestId("clave-fila-k1");
    await userEvent.click(screen.getByTestId("clave-crear"));
    await userEvent.type(screen.getByTestId("clave-nombre"), "n8n respaldo");
    await userEvent.click(screen.getByTestId("clave-guardar"));
    await userEvent.click(await screen.findByTestId("clave-listo"));
    await userEvent.click(screen.getByTestId("clave-cerrar-confirmar"));

    expect(screen.getByTestId("clave-crear")).toBeDisabled();
    expect(screen.getByTestId("clave-limite")).toBeInTheDocument();
  });

  it("shows the same notice if the server answers 409 anyway", async () => {
    createApiKey.mockRejectedValue(new ApiError("CLAVES_ACTIVAS_MAXIMAS", "Ya hay 2 claves activas."));
    await open();
    await userEvent.click(screen.getByTestId("clave-crear"));
    await userEvent.type(screen.getByTestId("clave-nombre"), "n8n respaldo");
    await userEvent.click(screen.getByTestId("clave-guardar"));

    expect(await screen.findByTestId("clave-limite")).toHaveTextContent("Ya hay 2 claves activas. Anula una para crear otra.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("clave-crear")).toBeDisabled();
  });
});
