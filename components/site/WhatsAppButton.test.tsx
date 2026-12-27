import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WhatsAppSubjectProvider, useWhatsAppSubject } from "@/lib/site/subject";
import { WhatsAppButton } from "./WhatsAppButton";
import { EMPTY, FULL, getPublicBusiness, pathname, renderWithBusiness } from "./siteTestSupport";

vi.mock("next/navigation", () => ({ usePathname: () => pathname() }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  getPublicBusiness: () => getPublicBusiness(),
}));

afterEach(() => {
  getPublicBusiness.mockReset();
  pathname.mockReturnValue("/");
});

const messageOf = (link: HTMLElement) => decodeURIComponent(link.getAttribute("href")!.split("?text=")[1]);

function NamesEquipment() {
  useWhatsAppSubject("el equipo Videoportero para casa");
  return null;
}

describe("WhatsAppButton", () => {
  it("names the equipment when a page asks for it, and goes back to the page when it leaves", async () => {
    pathname.mockReturnValue("/equipos/abc");
    const { rerender } = renderWithBusiness(
      <WhatsAppSubjectProvider>
        <NamesEquipment />
        <WhatsAppButton />
      </WhatsAppSubjectProvider>,
    );
    expect(messageOf(await screen.findByTestId("sitio-whatsapp"))).toContain("el equipo Videoportero para casa");
    rerender(
      <WhatsAppSubjectProvider>
        <WhatsAppButton />
      </WhatsAppSubjectProvider>,
    );
  });

  it("opens WhatsApp with the business number and names the page being viewed", async () => {
    pathname.mockReturnValue("/contacto");
    renderWithBusiness(<WhatsAppButton />);

    const link = await screen.findByTestId("sitio-whatsapp");
    expect(link.getAttribute("href")!.startsWith("https://wa.me/18095550101?text=")).toBe(true);
    expect(messageOf(link)).toBe("Hola, estoy viendo la página de contacto en el sitio de FLT Technologies.");
    expect(link).toHaveAccessibleName("Escribir por WhatsApp");
  });

  it("changes the message with the page", async () => {
    pathname.mockReturnValue("/reparar/ubicacion");
    renderWithBusiness(<WhatsAppButton />, FULL);

    expect(messageOf(await screen.findByTestId("sitio-whatsapp"))).toContain("la solicitud de reparación");
  });

  it("is not drawn when the business has no WhatsApp number", async () => {
    renderWithBusiness(<WhatsAppButton />, EMPTY);

    await vi.waitFor(() => expect(getPublicBusiness).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByTestId("sitio-whatsapp")).not.toBeInTheDocument();
  });

  it("is not drawn when the business data cannot be read", async () => {
    renderWithBusiness(<WhatsAppButton />, new Error("sin conexión"));

    await vi.waitFor(() => expect(getPublicBusiness).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByTestId("sitio-whatsapp")).not.toBeInTheDocument();
  });
});
