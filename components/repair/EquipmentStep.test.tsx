import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { RepairDraftProvider, useRepairDraft } from "@/lib/repair/draft";
import { EquipmentStep } from "./EquipmentStep";

const api = vi.hoisted(() => ({ getPublicBrands: vi.fn(), uploadPhoto: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

function Draft() {
  const { draft } = useRepairDraft();
  return <output data-testid="draft">{JSON.stringify(draft)}</output>;
}

function renderStep(onContinue = vi.fn()) {
  render(
    <RepairDraftProvider>
      <EquipmentStep onContinue={onContinue} />
      <Draft />
    </RepairDraftProvider>,
  );
  return onContinue;
}

const draftNow = () => JSON.parse(screen.getByTestId("draft").textContent ?? "{}");

beforeEach(() => {
  window.sessionStorage.clear();
  api.getPublicBrands.mockReset();
  api.getPublicBrands.mockResolvedValue([{ id: "b-kocom", name: "Kocom" }, { id: "b-golmar", name: "Golmar" }]);
});

describe("EquipmentStep", () => {
  it("lists the brands and always ends with «Otra»", async () => {
    renderStep();
    await screen.findByRole("option", { name: "Kocom" });
    const names = screen.getAllByRole("option").map((o) => o.textContent);
    expect(names).toEqual(["Elige la marca", "Kocom", "Golmar", "Otra"]);
  });

  it("REP-01: does not continue without brand, symptom or property type, and says which", async () => {
    const onContinue = renderStep();
    await screen.findByRole("option", { name: "Kocom" });

    await userEvent.click(screen.getByTestId("reparar-continuar"));

    expect(screen.getByTestId("reparar-marca-error")).toBeInTheDocument();
    expect(screen.getByTestId("reparar-sintomas-error")).toBeInTheDocument();
    expect(screen.getByTestId("reparar-inmueble-error")).toBeInTheDocument();
    expect(onContinue).not.toHaveBeenCalled();
  });

  it("REP-06: choosing «Otra» shows the brand field and it cannot stay empty (E2E-02)", async () => {
    const onContinue = renderStep();
    await screen.findByRole("option", { name: "Kocom" });
    expect(screen.queryByTestId("reparar-otra-marca")).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByTestId("reparar-marca"), "other");
    await userEvent.click(screen.getByTestId("reparar-sintoma-NoRing"));
    await userEvent.click(screen.getByTestId("reparar-inmueble-House"));
    await userEvent.click(screen.getByTestId("reparar-continuar"));

    expect(screen.getByTestId("reparar-otra-marca-error")).toBeInTheDocument();
    expect(onContinue).not.toHaveBeenCalled();

    await userEvent.type(screen.getByTestId("reparar-otra-marca"), "Fermax");
    await userEvent.click(screen.getByTestId("reparar-continuar"));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("REP-07: «Otro problema» shows a required description (E2E-02)", async () => {
    const onContinue = renderStep();
    await screen.findByRole("option", { name: "Kocom" });
    await userEvent.selectOptions(screen.getByTestId("reparar-marca"), "b-kocom");
    await userEvent.click(screen.getByTestId("reparar-inmueble-Apartment"));
    expect(screen.queryByTestId("reparar-descripcion")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("reparar-sintoma-Other"));
    await userEvent.click(screen.getByTestId("reparar-continuar"));

    expect(screen.getByTestId("reparar-descripcion-error")).toBeInTheDocument();
    expect(onContinue).not.toHaveBeenCalled();

    await userEvent.type(screen.getByTestId("reparar-descripcion"), "Se apaga con la lluvia");
    await userEvent.click(screen.getByTestId("reparar-continuar"));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("keeps what was typed in the draft so going back does not erase it", async () => {
    renderStep();
    await screen.findByRole("option", { name: "Kocom" });

    await userEvent.selectOptions(screen.getByTestId("reparar-marca"), "b-golmar");
    await userEvent.type(screen.getByTestId("reparar-modelo"), "G2+");
    await userEvent.click(screen.getByTestId("reparar-sintoma-NoImage"));
    await userEvent.click(screen.getByTestId("reparar-inmueble-Building"));

    expect(draftNow()).toMatchObject({ brand: "b-golmar", brandName: "Golmar", model: "G2+", symptoms: ["NoImage"], propertyType: "Building" });
    expect(JSON.parse(window.sessionStorage.getItem("flt-repair-draft")!)).toMatchObject({ brand: "b-golmar" });
  });

  it("starts with the saved draft when the person comes back", async () => {
    window.sessionStorage.setItem("flt-repair-draft", JSON.stringify({ brand: "b-kocom", model: "X1", symptoms: ["NoRing"], propertyType: "House", photos: [{ id: "p1", fileName: "puerta.jpg" }] }));
    renderStep();

    await waitFor(() => expect(screen.getByTestId("reparar-modelo")).toHaveValue("X1"));
    expect(screen.getByTestId("reparar-sintoma-NoRing")).toBeChecked();
    expect(screen.getByTestId("reparar-inmueble-House")).toBeChecked();
    expect(screen.getByTestId("fotos-foto-p1")).toHaveTextContent("puerta.jpg");
  });

  it("IMG-01: a photo that is too big is flagged before sending and the rest of the form is kept (E2E-20)", async () => {
    renderStep();
    await screen.findByRole("option", { name: "Kocom" });
    await userEvent.type(screen.getByTestId("reparar-modelo"), "G2+");

    await userEvent.upload(screen.getByTestId("fotos-input"), new File([new Uint8Array(10 * 1024 * 1024 + 1)], "grande.jpg", { type: "image/jpeg" }));

    expect(screen.getByTestId("fotos-error-grande.jpg")).toHaveTextContent("10 MB");
    expect(api.uploadPhoto).not.toHaveBeenCalled();
    expect(screen.getByTestId("reparar-modelo")).toHaveValue("G2+");
  });

  it("shows an error with a retry when the brands cannot be loaded, and «Otra» still works", async () => {
    api.getPublicBrands.mockReset();
    api.getPublicBrands.mockRejectedValueOnce(new ApiError("ERROR", "No pudimos cargar las marcas.")).mockResolvedValue([{ id: "b-kocom", name: "Kocom" }]);
    renderStep();

    expect(await screen.findByTestId("reparar-marcas-error")).toHaveTextContent("No pudimos cargar las marcas.");
    expect(screen.getByRole("option", { name: "Otra" })).toBeInTheDocument();

    await userEvent.click(screen.getByTestId("reparar-marcas-reintentar"));
    expect(await screen.findByRole("option", { name: "Kocom" })).toBeInTheDocument();
    expect(screen.queryByTestId("reparar-marcas-error")).not.toBeInTheDocument();
  });
});
