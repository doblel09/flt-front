import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PhotoViewer } from "./PhotoViewer";

const images = [
  { id: "i1", url: "http://x/1.png" }, { id: "i2", url: "http://x/2.png" }, { id: "i3", url: "http://x/3.png" }, { id: "i4", url: "http://x/4.png" },
];

const onClose = vi.fn();

function Host({ list = images, start = 0 }: { list?: typeof images; start?: number }) {
  const [index, setIndex] = useState(start);
  return <PhotoViewer p="equipo" images={list} index={index} name="Videoportero" onIndex={setIndex} onClose={onClose} />;
}

const scale = () => Number(screen.getByTestId("equipo-ampliada-lienzo").getAttribute("data-scale"));
const pos = () => {
  const el = screen.getByTestId("equipo-ampliada-lienzo");
  return { x: Number(el.getAttribute("data-x")), y: Number(el.getAttribute("data-y")) };
};
const stage = () => screen.getByTestId("equipo-ampliada-visor");

function pointer(type: string, init: { id: number; x: number; y: number; kind?: string }) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: init.x, clientY: init.y });
  Object.assign(event, { pointerId: init.id, pointerType: init.kind ?? "mouse" });
  fireEvent(stage(), event);
}

beforeEach(() => {
  onClose.mockReset();
  // jsdom no mide: el visor mide 400 × 600.
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 400, bottom: 600, width: 400, height: 600, toJSON: () => ({}) });
});
afterEach(() => vi.restoreAllMocks());

describe("PhotoViewer", () => {
  it("is a modal dialog named «Foto ampliada» with the focus on «Cerrar»", () => {
    render(<Host />);
    const dialog = screen.getByRole("dialog", { name: "Foto ampliada" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByTestId("equipo-ampliada-cerrar")).toHaveFocus();
    expect(screen.getByTestId("equipo-ampliada-imagen")).toHaveAttribute("src", "http://x/1.png");
  });

  it("closes with the button, Escape and a tap outside, but not tapping the photo or the controls", async () => {
    render(<Host />);
    await userEvent.click(screen.getByTestId("equipo-ampliada-cerrar"));
    expect(onClose).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
    await userEvent.click(stage());
    expect(onClose).toHaveBeenCalledTimes(3);
    await userEvent.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledTimes(4);

    await userEvent.click(screen.getByTestId("equipo-ampliada-imagen"));
    await userEvent.click(screen.getByTestId("equipo-ampliada-acercar"));
    await userEvent.click(screen.getByTestId("equipo-ampliada-siguiente"));
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it("keeps the focus inside while tabbing in both directions", async () => {
    render(<Host />);
    const close = screen.getByTestId("equipo-ampliada-cerrar");
    expect(close).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByTestId("equipo-ampliada-acercar")).toHaveFocus(); // Alejar está deshabilitado: la última es Acercar
    await userEvent.tab();
    expect(close).toHaveFocus();
    for (let i = 0; i < 12; i++) {
      await userEvent.tab();
      expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    }
  });

  it("shows «2 de 4» and steps with wrap-around, always enabled", async () => {
    render(<Host />);
    expect(screen.getByTestId("equipo-ampliada-contador")).toHaveTextContent("1 de 4");
    expect(screen.getByTestId("equipo-ampliada-anterior")).toBeEnabled();
    await userEvent.click(screen.getByTestId("equipo-ampliada-anterior"));
    expect(screen.getByTestId("equipo-ampliada-contador")).toHaveTextContent("4 de 4");
    expect(screen.getByTestId("equipo-ampliada-imagen")).toHaveAttribute("src", "http://x/4.png");
    await userEvent.click(screen.getByTestId("equipo-ampliada-siguiente"));
    expect(screen.getByTestId("equipo-ampliada-contador")).toHaveTextContent("1 de 4");
    await userEvent.click(screen.getByTestId("equipo-ampliada-siguiente"));
    expect(screen.getByTestId("equipo-ampliada-contador")).toHaveTextContent("2 de 4");
  });

  it("with a single photo there is no previous, next nor counter", () => {
    render(<Host list={images.slice(0, 1)} />);
    expect(screen.queryByTestId("equipo-ampliada-anterior")).not.toBeInTheDocument();
    expect(screen.queryByTestId("equipo-ampliada-siguiente")).not.toBeInTheDocument();
    expect(screen.queryByTestId("equipo-ampliada-contador")).not.toBeInTheDocument();
    expect(screen.getByTestId("equipo-ampliada-acercar")).toBeInTheDocument();
  });

  it("zooms with the buttons between 1× and 4× and disables them at the limits", async () => {
    render(<Host />);
    expect(scale()).toBe(1);
    expect(screen.getByTestId("equipo-ampliada-alejar")).toBeDisabled();
    expect(screen.getByTestId("equipo-ampliada-acercar")).toBeEnabled();

    await userEvent.click(screen.getByTestId("equipo-ampliada-acercar"));
    expect(scale()).toBeGreaterThan(1);
    expect(screen.getByTestId("equipo-ampliada-alejar")).toBeEnabled();
    for (let i = 0; i < 6; i++) if (!(screen.getByTestId("equipo-ampliada-acercar") as HTMLButtonElement).disabled) await userEvent.click(screen.getByTestId("equipo-ampliada-acercar"));
    expect(scale()).toBe(4);
    expect(screen.getByTestId("equipo-ampliada-acercar")).toBeDisabled();
    for (let i = 0; i < 8; i++) if (!(screen.getByTestId("equipo-ampliada-alejar") as HTMLButtonElement).disabled) await userEvent.click(screen.getByTestId("equipo-ampliada-alejar"));
    expect(scale()).toBe(1);
    expect(screen.getByTestId("equipo-ampliada-alejar")).toBeDisabled();
  });

  it("shows «Arrastra para moverte» only while zoomed in", async () => {
    render(<Host />);
    expect(screen.queryByText("Arrastra para moverte")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("equipo-ampliada-acercar"));
    expect(screen.getByText("Arrastra para moverte")).toBeInTheDocument();
  });

  it("double click zooms in and a second one goes back to 1×", async () => {
    render(<Host />);
    await userEvent.dblClick(screen.getByTestId("equipo-ampliada-imagen"));
    expect(scale()).toBeGreaterThan(1);
    await userEvent.dblClick(screen.getByTestId("equipo-ampliada-imagen"));
    expect(scale()).toBe(1);
  });

  it("zooms with the wheel and with + and −", async () => {
    render(<Host />);
    fireEvent.wheel(stage(), { deltaY: -100 });
    expect(scale()).toBeGreaterThan(1);
    fireEvent.wheel(stage(), { deltaY: 100 });
    expect(scale()).toBe(1);
    await userEvent.keyboard("+");
    expect(scale()).toBeGreaterThan(1);
    await userEvent.keyboard("-");
    expect(scale()).toBe(1);
  });

  it("drags only when zoomed in, and never out of the viewer", async () => {
    render(<Host />);
    pointer("pointerdown", { id: 1, x: 200, y: 300 });
    pointer("pointermove", { id: 1, x: 260, y: 340 });
    pointer("pointerup", { id: 1, x: 260, y: 340 });
    expect(pos()).toEqual({ x: 0, y: 0 });

    await userEvent.click(screen.getByTestId("equipo-ampliada-acercar")); // 1.5×: puede moverse hasta 100 px a los lados
    pointer("pointerdown", { id: 1, x: 200, y: 300 });
    pointer("pointermove", { id: 1, x: 240, y: 280 });
    expect(pos()).toEqual({ x: 40, y: -20 });
    pointer("pointermove", { id: 1, x: 900, y: 280 });
    expect(pos().x).toBe(100);
    pointer("pointerup", { id: 1, x: 900, y: 280 });
    expect(onClose).not.toHaveBeenCalled(); // terminar un arrastre no cierra
  });

  it("pinches with two fingers", () => {
    render(<Host />);
    pointer("pointerdown", { id: 1, x: 150, y: 300, kind: "touch" });
    pointer("pointerdown", { id: 2, x: 250, y: 300, kind: "touch" });
    pointer("pointermove", { id: 2, x: 350, y: 300, kind: "touch" });
    expect(scale()).toBeCloseTo(2, 1);
    pointer("pointerup", { id: 2, x: 350, y: 300, kind: "touch" });
    pointer("pointerup", { id: 1, x: 150, y: 300, kind: "touch" });
  });

  it("a double tap zooms in", () => {
    render(<Host />);
    for (let i = 0; i < 2; i++) {
      pointer("pointerdown", { id: 1, x: 200, y: 300, kind: "touch" });
      pointer("pointerup", { id: 1, x: 200, y: 300, kind: "touch" });
    }
    expect(scale()).toBeGreaterThan(1);
  });

  it("goes back to 1× when the photo changes", async () => {
    render(<Host />);
    await userEvent.click(screen.getByTestId("equipo-ampliada-acercar"));
    expect(scale()).toBeGreaterThan(1);
    await userEvent.click(screen.getByTestId("equipo-ampliada-siguiente"));
    expect(scale()).toBe(1);
    expect(pos()).toEqual({ x: 0, y: 0 });
  });

  it("with pointer capture the click lands on the viewer: tapping the drawn photo does not close, tapping its empty margin does", () => {
    render(<Host />);
    const img = screen.getByTestId("equipo-ampliada-imagen");
    Object.defineProperty(img, "naturalWidth", { value: 400 });
    Object.defineProperty(img, "naturalHeight", { value: 300 }); // dibujada de 400 × 300 centrada en el visor de 400 × 600
    fireEvent.click(stage(), { clientX: 200, clientY: 300 });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(stage(), { clientX: 200, clientY: 20 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("arrows change the photo at 1× and pan when zoomed in", async () => {
    render(<Host />);
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByTestId("equipo-ampliada-contador")).toHaveTextContent("2 de 4");
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByTestId("equipo-ampliada-contador")).toHaveTextContent("1 de 4");
    await userEvent.click(screen.getByTestId("equipo-ampliada-acercar"));
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByTestId("equipo-ampliada-contador")).toHaveTextContent("1 de 4");
    expect(pos().x).toBeGreaterThan(0);
  });
});
