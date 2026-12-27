import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { AdminDraftDto } from "@/lib/api/types";
import { setViewport } from "@/test-utils/viewport";
import { DraftsSection } from "./DraftsSection";

const { getPanelDrafts, revokePanelDraft } = vi.hoisted(() => ({ getPanelDrafts: vi.fn(), revokePanelDraft: vi.fn() }));
vi.mock("@/lib/api/client", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api/client")>()), getPanelDrafts, revokePanelDraft }));

// «Ahora» = 26 dic 2026, 10:00 a. m. en Santo Domingo (UTC-4).
const NOW = new Date("2026-12-26T14:00:00Z");

const repair: AdminDraftDto = {
  id: "b1", type: "Repair", summary: "Reparación: portero no abre", conversation: "wa-…4f2a",
  createdAt: "2026-12-26T13:15:00Z", expiresAt: "2026-12-27T13:15:00Z", status: "Open", requestedDate: null,
};
const installation: AdminDraftDto = {
  id: "b2", type: "Installation", summary: "Intercomunicador, 2 equipos", conversation: "wa-…c81d",
  createdAt: "2026-12-25T19:15:00Z", expiresAt: "2026-12-26T19:15:00Z", status: "Open", requestedDate: null,
};
const expired: AdminDraftDto = {
  id: "b3", type: "Electronics", summary: "Auriculares y cargador, 2 artículos", conversation: "wa-…9b07",
  createdAt: "2026-12-24T15:40:00Z", expiresAt: "2026-12-25T15:40:00Z", status: "Expired", requestedDate: null,
};
const revoked: AdminDraftDto = {
  id: "b4", type: "Installation", summary: "Control de acceso, 1 equipo", conversation: "wa-…2e65",
  createdAt: "2026-12-23T20:05:00Z", expiresAt: "2026-12-24T20:05:00Z", status: "Revoked", requestedDate: null,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  getPanelDrafts.mockReset().mockResolvedValue([repair, installation, expired, revoked]);
  revokePanelDraft.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

async function open(width = 360) {
  setViewport(width);
  render(<DraftsSection />);
  await screen.findByTestId("borradores-fila-b1");
}

describe("DraftsSection — la lista (BOR-12)", () => {
  it("shows the title, the note and a loading state first", () => {
    getPanelDrafts.mockReturnValue(new Promise(() => {}));
    render(<DraftsSection />);

    expect(screen.getByTestId("borradores-seccion")).toHaveTextContent("Borradores del chatbot");
    expect(screen.getByTestId("borradores-seccion")).toHaveTextContent(
      "Solo el administrador. Son los borradores que el chatbot preparó y aún no se completan. No tienen datos personales.",
    );
    expect(screen.getByTestId("borradores-cargando")).toHaveAccessibleName("Cargando");
  });

  it("lists every draft as a card on a phone with type, summary, conversation, dates and state", async () => {
    await open(360);

    const open1 = within(screen.getByTestId("borradores-fila-b1"));
    expect(open1.getByText("Reparación", { selector: "span" })).toBeInTheDocument();
    expect(open1.getByText("Abierto")).toBeInTheDocument();
    expect(open1.getByText("Reparación: portero no abre")).toBeInTheDocument();
    expect(open1.getByText("wa-…4f2a")).toBeInTheDocument();
    expect(open1.getByText("Hoy, 9:15 a. m.")).toBeInTheDocument();
    expect(open1.getByText("mañana 9:15 a. m.")).toBeInTheDocument();

    const open2 = within(screen.getByTestId("borradores-fila-b2"));
    expect(open2.getByText("Ayer, 3:15 p. m.")).toBeInTheDocument();
    expect(open2.getByText("hoy 3:15 p. m.")).toBeInTheDocument();

    const old = within(screen.getByTestId("borradores-fila-b3"));
    expect(old.getByText("Vencido")).toBeInTheDocument();
    expect(old.getByText("24 dic, 11:40 a. m.")).toBeInTheDocument();
    expect(old.getByText("Venció")).toBeInTheDocument();
    expect(old.getByText("25 dic, 11:40 a. m.")).toBeInTheDocument();

    expect(within(screen.getByTestId("borradores-fila-b4")).getByText("Anulado", { selector: "span.font-semibold" })).toBeInTheDocument();
  });

  it("is a table from 768 px with the design columns and the actions column only for screen readers", async () => {
    await open(1024);

    const table = within(screen.getByRole("table", { name: "Borradores del chatbot" }));
    for (const header of ["Tipo", "Resumen", "Conversación", "Creado", "Vence", "Estado"]) expect(table.getByRole("columnheader", { name: header })).toBeInTheDocument();
    expect(table.getByText("Acciones")).toHaveClass("sr-only");
    const row = within(screen.getByTestId("borradores-fila-b1"));
    expect(row.getByText("Vence mañana 9:15 a. m.")).toBeInTheDocument();
    expect(within(screen.getByTestId("borradores-fila-b3")).getByText("Venció 25 dic, 11:40 a. m.")).toBeInTheDocument();
    expect(within(screen.getByTestId("borradores-fila-b4")).getByText("Anulado", { selector: "td" })).toBeInTheDocument();
  });

  it("offers Anular only on open drafts, named with their type and conversation", async () => {
    await open(360);

    expect(screen.getByTestId("borradores-anular-b1")).toHaveAccessibleName("Anular el borrador Reparación de wa-…4f2a");
    expect(screen.getByTestId("borradores-anular-b2")).toHaveAccessibleName("Anular el borrador Instalación de wa-…c81d");
    expect(screen.queryByTestId("borradores-anular-b3")).not.toBeInTheDocument();
    expect(screen.queryByTestId("borradores-anular-b4")).not.toBeInTheDocument();
  });

  it("says there are no open drafts when the list is empty", async () => {
    getPanelDrafts.mockResolvedValue([]);
    render(<DraftsSection />);

    expect(await screen.findByTestId("borradores-vacio")).toHaveTextContent("No hay borradores abiertos.");
  });

  it("shows the error with Reintentar and loads again", async () => {
    getPanelDrafts.mockRejectedValueOnce(new Error("sin red"));
    render(<DraftsSection />);

    const error = await screen.findByTestId("borradores-error");
    expect(error).toHaveTextContent("No se pudieron cargar los borradores.");
    expect(error).toHaveTextContent("Revisa tu conexión e inténtalo de nuevo.");

    await userEvent.click(screen.getByTestId("borradores-reintentar"));
    expect(await screen.findByTestId("borradores-fila-b1")).toBeInTheDocument();
    expect(screen.queryByTestId("borradores-error")).not.toBeInTheDocument();
    expect(getPanelDrafts).toHaveBeenCalledTimes(2);
  });
});

describe("DraftsSection — anular (BOR-12)", () => {
  it("asks for confirmation naming the draft, and Cancelar changes nothing", async () => {
    await open();
    await userEvent.click(screen.getByTestId("borradores-anular-b1"));

    const dialog = screen.getByRole("dialog", { name: "¿Anular este borrador?" });
    expect(dialog).toHaveTextContent("El enlace dejará de funcionar de inmediato. El cliente verá que ya no es válido.");
    expect(dialog).toHaveTextContent("Borrador: Reparación: portero no abre, conversación wa-…4f2a");
    expect(screen.getByTestId("borradores-confirmar-anular")).toHaveTextContent("Anular");

    await userEvent.click(screen.getByTestId("borradores-cancelar-anular"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(revokePanelDraft).not.toHaveBeenCalled();
    expect(screen.getByTestId("borradores-anular-b1")).toBeInTheDocument();
  });

  it("revokes the draft on confirm, leaves it grey as Anulado and removes its button", async () => {
    await open();
    await userEvent.click(screen.getByTestId("borradores-anular-b1"));
    await userEvent.click(screen.getByTestId("borradores-confirmar-anular"));

    await waitFor(() => expect(screen.queryByTestId("borradores-anular-b1")).not.toBeInTheDocument());
    expect(revokePanelDraft).toHaveBeenCalledTimes(1);
    expect(revokePanelDraft).toHaveBeenCalledWith("b1");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("borradores-fila-b1")).getByText("Anulado")).toBeInTheDocument();
    expect(screen.getByTestId("borradores-anular-b2")).toBeInTheDocument();
  });

  it("shows the server message when revoking fails and keeps the draft open", async () => {
    revokePanelDraft.mockRejectedValue(new ApiError("BORRADOR_NO_ENCONTRADO", "No se encontró ese borrador."));
    await open();
    await userEvent.click(screen.getByTestId("borradores-anular-b2"));
    await userEvent.click(screen.getByTestId("borradores-confirmar-anular"));

    expect(await screen.findByTestId("borradores-error-accion")).toHaveTextContent("No se encontró ese borrador.");
    expect(screen.getByTestId("borradores-anular-b2")).toBeInTheDocument();
  });

  it("falls back to a generic message on an unknown failure", async () => {
    revokePanelDraft.mockRejectedValue(new Error("boom"));
    await open();
    await userEvent.click(screen.getByTestId("borradores-anular-b1"));
    await userEvent.click(screen.getByTestId("borradores-confirmar-anular"));

    expect(await screen.findByTestId("borradores-error-accion")).toHaveTextContent("Ocurrió un error inesperado. Intenta de nuevo.");
  });

  it("repeating the revoke on an already revoked draft is harmless: the same row stays Anulado", async () => {
    // El servidor da 204 también al repetir; si otro administrador ya lo anuló, la fila se queda gris.
    await open();
    await userEvent.click(screen.getByTestId("borradores-anular-b1"));
    await userEvent.click(screen.getByTestId("borradores-confirmar-anular"));
    await waitFor(() => expect(screen.queryByTestId("borradores-anular-b1")).not.toBeInTheDocument());

    expect(screen.queryByTestId("borradores-error-accion")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("borradores-fila-b1")).getByText("Anulado")).toBeInTheDocument();
  });

  it("works the same from the table on a wide screen", async () => {
    await open(1280);
    await userEvent.click(screen.getByTestId("borradores-anular-b2"));
    await userEvent.click(screen.getByTestId("borradores-confirmar-anular"));

    await waitFor(() => expect(revokePanelDraft).toHaveBeenCalledWith("b2"));
    await waitFor(() => expect(screen.queryByTestId("borradores-anular-b2")).not.toBeInTheDocument());
  });
});
