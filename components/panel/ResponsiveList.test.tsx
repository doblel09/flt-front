import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { setViewport } from "@/test-utils/viewport";
import { ResponsiveList } from "./ResponsiveList";
import type { ListColumn } from "./ResponsiveList";

type Item = { id: string; number: string; customer: string; total: string };
const items: Item[] = [
  { id: "a1", number: "0001", customer: "Ana Pérez", total: "RD$1,420" },
  { id: "a2", number: "0002", customer: "José Marte", total: "RD$1,305" },
];
const columns: ListColumn<Item>[] = [
  { key: "number", header: "Orden", cell: (i) => <span data-testid={`x-numero-${i.id}`}>{i.number}</span> },
  { key: "customer", header: "Cliente", cell: (i) => i.customer },
  { key: "total", header: "Total", align: "right", cell: (i) => i.total },
];

function renderList() {
  return render(
    <ResponsiveList
      label="Órdenes"
      items={items}
      getKey={(i) => i.id}
      href={(i) => `/panel/ordenes/${i.id}`}
      rowTestId={(i) => `x-fila-${i.id}`}
      columns={columns}
      card={(i) => (
        <p>
          <span data-testid={`x-numero-${i.id}`}>{i.number}</span> · {i.customer} · {i.total}
        </p>
      )}
    />,
  );
}

describe("ResponsiveList (026.5, RSP-03)", () => {
  it("on a phone shows one card per item, each a link, and no table", () => {
    setViewport(360);
    renderList();

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Órdenes" })).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByTestId("x-fila-a1")).toHaveAttribute("href", "/panel/ordenes/a1");
    expect(screen.getByTestId("x-fila-a1")).toHaveTextContent("0001 · Ana Pérez · RD$1,420");
  });

  it("from 768 px shows a table with the same rows, headers and links, and no cards", () => {
    setViewport(768);
    renderList();

    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Órdenes" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Orden", "Cliente", "Total"]);
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(screen.getByTestId("x-fila-a1")).toHaveTextContent("0001Ana PérezRD$1,420");
    expect(screen.getByTestId("x-fila-a2")).toHaveTextContent("José Marte");
    expect(within(screen.getByTestId("x-fila-a1")).getByRole("link")).toHaveAttribute("href", "/panel/ordenes/a1");
  });

  it("renders every inner data-testid once in both layouts", () => {
    for (const width of [360, 1280]) {
      setViewport(width);
      const { unmount } = renderList();
      expect(screen.getAllByTestId("x-numero-a1")).toHaveLength(1);
      expect(screen.getAllByTestId("x-fila-a2")).toHaveLength(1);
      unmount();
    }
  });

  it("without href the rows are not links: the card is a list item and the table has its own testids", () => {
    for (const width of [360, 1280]) {
      setViewport(width);
      const { unmount } = render(
        <ResponsiveList
          label="Usuarios"
          items={items}
          getKey={(i) => i.id}
          rowTestId={(i) => `x-fila-${i.id}`}
          cardTestId={(i) => `x-tarjeta-${i.id}`}
          tableTestId="x-tabla"
          columns={columns.map((c) => (c.key === "total" ? { ...c, cell: (i: Item) => <button data-testid={`x-accion-${i.id}`}>{i.total}</button> } : c))}
          card={(i) => <button data-testid={`x-accion-${i.id}`}>{i.customer}</button>}
        />,
      );
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
      expect(screen.getAllByTestId("x-accion-a1")).toHaveLength(1);
      if (width === 360) expect(screen.getByTestId("x-tarjeta-a1").tagName).toBe("LI");
      else {
        expect(screen.getByTestId("x-tabla")).toBeInTheDocument();
        expect(screen.getByTestId("x-fila-a1").tagName).toBe("TR");
      }
      unmount();
    }
  });
});

describe("ResponsiveList column className", () => {
  it("applies the column's className to its header and to its cells", () => {
    setViewport(768);
    render(
      <ResponsiveList
        label="Órdenes"
        items={items}
        getKey={(i) => i.id}
        rowTestId={(i) => `x-fila-${i.id}`}
        columns={columns.map((c) => (c.key === "customer" ? { ...c, className: "hidden min-[1024px]:table-cell" } : c))}
        card={(i) => <p>{i.number}</p>}
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Cliente" })).toHaveClass("hidden");
    expect(screen.getByText("Ana Pérez").closest("td")).toHaveClass("hidden", "min-[1024px]:table-cell");
    expect(screen.getByRole("columnheader", { name: "Total" })).not.toHaveClass("hidden");
  });
});
