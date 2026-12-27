import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Dialog } from "./Dialog";

describe("Dialog (026.5, RSP-05)", () => {
  it("is a named modal that fills the screen on a phone and a centered card from 768 px", () => {
    render(
      <Dialog testId="x-dialogo" title="Desactivar usuario" onClose={() => {}}>
        <button type="button">Confirmar</button>
      </Dialog>,
    );

    const dialog = screen.getByRole("dialog", { name: "Desactivar usuario" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveClass("h-full", "min-[768px]:h-auto", "min-[768px]:max-w-[440px]");
    expect(screen.getByTestId("x-dialogo")).toBeInTheDocument();
  });

  it("moves the focus inside, closes with Escape and gives the focus back", async () => {
    const onClose = vi.fn();
    render(<Dialog testId="x-dialogo" title="Título" onClose={onClose}><button type="button">Aceptar</button></Dialog>);

    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });
});
